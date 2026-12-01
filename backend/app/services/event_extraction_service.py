"""Event extraction into proposed timeline rows."""

from __future__ import annotations

import hashlib

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.enums import (
    ApprovalStatus,
    RelationshipType,
    TimelineUpdateStatus,
)
from app.core.errors import AppError
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.job import ProcessingJob
from app.models.testimony import Testimony
from app.models.timeline import TimelineUpdate
from app.providers.llm import AnswerContext, EventExtractionRequest, get_llm
from app.providers.llm.prompts import events as events_prompt
from app.schemas.ai import TestimonyAnalysis
from app.services import audit_service, clarification_service
from app.services.testimony_analysis_service import latest_analysis
from app.services.testimony_service import effective_transcript


def _input_hash(
    transcript: str, analysis_id: str | None, answers: list[AnswerContext]
) -> str:
    digest = hashlib.sha256()
    digest.update(events_prompt.PROMPT_VERSION.encode("utf-8"))
    digest.update(transcript.encode("utf-8"))
    digest.update(b"|")
    digest.update((analysis_id or "").encode("utf-8"))
    for answer in answers:
        digest.update(
            f"|{answer.key}:{answer.answer_kind}:{answer.answer}".encode()
        )
    return digest.hexdigest()


def latest_update(db: Session, testimony_id: str) -> TimelineUpdate | None:
    return db.scalar(
        select(TimelineUpdate)
        .where(TimelineUpdate.originating_testimony_id == testimony_id)
        .order_by(TimelineUpdate.created_at.desc())
    )


def _delete_proposed_rows(db: Session, update_id: str) -> None:
    db.execute(
        delete(EventRelationship).where(EventRelationship.timeline_update_id == update_id)
    )
    db.execute(delete(Conflict).where(Conflict.timeline_update_id == update_id))
    events = db.scalars(select(Event).where(Event.timeline_update_id == update_id)).all()
    for event in events:
        db.delete(event)


def run_event_extraction(
    db: Session, testimony: Testimony, job: ProcessingJob
) -> TimelineUpdate:
    transcript = effective_transcript(testimony)
    if not transcript:
        raise AppError(
            422,
            "transcript_required",
            "A transcript is required before events can be extracted.",
        )

    analysis_record = latest_analysis(db, testimony.id)
    analysis = (
        TestimonyAnalysis.model_validate(analysis_record.analysis)
        if analysis_record is not None
        else None
    )
    answers = clarification_service.answered_contexts(db, testimony.id)
    digest = _input_hash(
        transcript, analysis_record.id if analysis_record else None, answers
    )

    latest = latest_update(db, testimony.id)
    if (
        latest is not None
        and latest.input_hash == digest
        and latest.status
        in {
            TimelineUpdateStatus.PENDING.value,
            TimelineUpdateStatus.APPROVED.value,
        }
    ):
        audit_service.record(
            db,
            action="events.extraction_skipped",
            target_type="timeline_update",
            target_id=latest.id,
            case_id=testimony.case_id,
            user_id=job.payload.get("requested_by"),
            metadata={"reason": "unchanged input hash"},
        )
        db.commit()
        return latest

    pending_updates = db.scalars(
        select(TimelineUpdate).where(
            TimelineUpdate.originating_testimony_id == testimony.id,
            TimelineUpdate.status == TimelineUpdateStatus.PENDING.value,
        )
    ).all()
    affected_updates: set[str] = set()
    for pending in pending_updates:
        from app.services.correlation_service import invalidate_dependents

        affected_updates.update(invalidate_dependents(db, pending.id))
        _delete_proposed_rows(db, pending.id)
        pending.status = TimelineUpdateStatus.SUPERSEDED.value

    update = TimelineUpdate(
        case_id=testimony.case_id,
        originating_testimony_id=testimony.id,
        status=TimelineUpdateStatus.PENDING.value,
        input_hash=digest,
        created_by=job.payload.get("requested_by"),
    )
    db.add(update)
    db.flush()

    llm = get_llm()
    extracted = llm.extract_events(
        EventExtractionRequest(
            transcript=transcript,
            analysis=analysis,
            answers=answers,
            scenario_key=testimony.scenario_key,
            witness_identifier=testimony.witness.identifier if testimony.witness else None,
        )
    )
    if not extracted.events:
        raise AppError(
            422,
            "no_events_extracted",
            "The account did not yield any discrete events.",
        )

    previous_event: Event | None = None
    for extracted_event in extracted.events:
        event = Event(
            case_id=testimony.case_id,
            timeline_update_id=update.id,
            title=extracted_event.title,
            summary=extracted_event.summary,
            actors=extracted_event.actors,
            objects=extracted_event.objects,
            action=extracted_event.action,
            temporal_data=extracted_event.temporal_data.model_dump(mode="json"),
            location_data=(
                {"description": extracted_event.location} if extracted_event.location else {}
            ),
            chronology_index=float(extracted_event.sequence),
            approval_status=ApprovalStatus.PROPOSED.value,
        )
        db.add(event)
        db.flush()

        db.add(
            Observation(
                case_id=testimony.case_id,
                event_id=event.id,
                testimony_id=testimony.id,
                witness_id=testimony.witness_id,
                description=extracted_event.summary,
                source_excerpt=extracted_event.excerpt,
                source_type=extracted_event.source_type.value,
                certainty=extracted_event.certainty.value,
                actors=extracted_event.actors,
                objects=extracted_event.objects,
                action=extracted_event.action,
                temporal_data=extracted_event.temporal_data.model_dump(mode="json"),
                spatial_data=(
                    {"description": extracted_event.spatial_data}
                    if extracted_event.spatial_data
                    else {}
                ),
                approval_status=ApprovalStatus.PROPOSED.value,
                timeline_update_id=update.id,
            )
        )

        if previous_event is not None:
            db.add(
                EventRelationship(
                    case_id=testimony.case_id,
                    source_event_id=previous_event.id,
                    target_event_id=event.id,
                    relationship_type=RelationshipType.BEFORE.value,
                    confidence="inferred",
                    explanation="The witness described this event next.",
                    source_references=[
                        {"testimony_id": testimony.id, "excerpt": extracted_event.excerpt}
                    ],
                    approval_status=ApprovalStatus.PROPOSED.value,
                    timeline_update_id=update.id,
                )
            )
        previous_event = event

    count = len(extracted.events)
    witness_label = testimony.witness.identifier if testimony.witness else "witness"
    update.summary = f"{count} proposed events from {witness_label}."
    update.proposed_changes = {
        "testimony_id": testimony.id,
        "witness_identifier": witness_label,
        "new_events": count,
        "observations": count,
        "relationships": max(0, count - 1),
    }
    update.requires_correlation = True

    audit_service.record(
        db,
        action="events.extracted",
        target_type="timeline_update",
        target_id=update.id,
        case_id=testimony.case_id,
        user_id=job.payload.get("requested_by"),
        metadata={"events": count, "witness_identifier": witness_label},
    )
    db.commit()
    db.refresh(update)
    if affected_updates:
        from app.services.correlation_service import recompute_dependents

        recompute_dependents(affected_updates)
    return update


def events_for_testimony(db: Session, testimony_id: str) -> list[Event]:
    events = db.scalars(
        select(Event)
        .join(Observation, Observation.event_id == Event.id)
        .where(Observation.testimony_id == testimony_id)
        .order_by(Event.chronology_index, Event.created_at)
    ).unique()
    return list(events)
