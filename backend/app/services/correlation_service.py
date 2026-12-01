"""Phase 5: multi-witness event correlation, conflicts and corroboration."""

from __future__ import annotations

from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.enums import (
    ApprovalStatus,
    JobType,
    TimelineUpdateStatus,
)
from app.core.errors import AppError
from app.core.permissions import TestimonyAccess
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.testimony import Testimony
from app.models.timeline import TimelineUpdate
from app.models.witness import Witness
from app.providers.llm import (
    ConflictDetectionRequest,
    CorrelationRequest,
    get_llm,
)
from app.schemas.correlation import (
    ConflictFinding,
    ConflictFindings,
    CorrelationDecisions,
)
from app.services import audit_service, job_service
from app.services.correlation_features import (
    FeatureSet,
    apply_guardrails,
    build_features,
    deterministic_class,
    directions,
    verb_groups,
)

_RANK = {
    "strong_match": 3,
    "possible_match": 2,
    "ambiguous_match": 1,
    "no_match": 0,
}


def pending_update(db: Session, testimony_id: str) -> TimelineUpdate | None:
    return db.scalar(
        select(TimelineUpdate)
        .where(
            TimelineUpdate.originating_testimony_id == testimony_id,
            TimelineUpdate.status == TimelineUpdateStatus.PENDING.value,
        )
        .order_by(TimelineUpdate.created_at.desc())
    )


def source_events(db: Session, update_id: str) -> list[Event]:
    return list(
        db.scalars(
            select(Event)
            .where(Event.timeline_update_id == update_id)
            .order_by(Event.chronology_index, Event.created_at)
        ).all()
    )


def _primary_observation(db: Session, event_id: str) -> Observation | None:
    return db.scalar(
        select(Observation)
        .where(Observation.event_id == event_id)
        .order_by(Observation.created_at)
    )


def _observation_payload(observation: Observation, witness: Witness | None) -> dict[str, Any]:
    return {
        "id": observation.id,
        "witness_id": observation.witness_id,
        "witness_identifier": witness.identifier if witness else "Unknown",
        "testimony_id": observation.testimony_id,
        "description": observation.description,
        "excerpt": observation.source_excerpt,
        "certainty": observation.certainty,
        "source_type": observation.source_type,
        "actors": observation.actors or [],
        "objects": observation.objects or [],
        "action": observation.action,
        "temporal_data": observation.temporal_data or {},
        "spatial_data": observation.spatial_data or {},
    }


def _event_payload(
    event: Event, observation: Observation | None, witness: Witness | None
) -> dict[str, Any]:
    return {
        "id": event.id,
        "sequence": int(event.chronology_index or 0),
        "title": event.title,
        "summary": event.summary,
        "actors": event.actors or [],
        "objects": event.objects or [],
        "action": event.action,
        "location": (event.location_data or {}).get("description", ""),
        "location_data": event.location_data or {},
        "temporal_data": event.temporal_data or {},
        "approval_status": event.approval_status,
        "observation": _observation_payload(observation, witness) if observation else None,
    }


def _candidate_rows(db: Session, case_id: str, source_testimony_id: str) -> list[dict[str, Any]]:
    approved = list(
        db.scalars(
            select(Event).where(
                Event.case_id == case_id,
                Event.approval_status == ApprovalStatus.APPROVED.value,
            )
        ).all()
    )
    proposed = list(
        db.scalars(
            select(Event)
            .join(TimelineUpdate, TimelineUpdate.id == Event.timeline_update_id)
            .where(
                Event.case_id == case_id,
                Event.approval_status == ApprovalStatus.PROPOSED.value,
                TimelineUpdate.status == TimelineUpdateStatus.PENDING.value,
                TimelineUpdate.originating_testimony_id != source_testimony_id,
            )
        ).all()
    )

    rows: list[dict[str, Any]] = []
    for event in {item.id: item for item in [*approved, *proposed]}.values():
        observation = _primary_observation(db, event.id)
        if observation is None or observation.testimony_id == source_testimony_id:
            continue
        witness = db.get(Witness, observation.witness_id)
        rows.append(
            {
                "event": event,
                "payload": _event_payload(event, observation, witness),
                "upstream_update_id": event.timeline_update_id
                if event.approval_status == ApprovalStatus.PROPOSED.value
                else None,
                "witness": witness,
            }
        )
    return rows


def request_correlation(
    db: Session, access: TestimonyAccess
) -> tuple[Any, bool]:
    testimony = access.testimony
    update = pending_update(db, testimony.id)
    if update is None or not source_events(db, update.id):
        raise AppError(
            422,
            "events_required",
            "Extract events for this testimony before running correlation.",
        )
    if job_service.retries_exhausted(db, testimony.id, JobType.CORRELATE_EVENTS.value):
        raise AppError(
            409,
            "max_attempts_reached",
            "Correlation has reached its retry limit for this testimony.",
        )
    active = job_service.active_job(db, testimony.id, JobType.CORRELATE_EVENTS.value)
    if active is not None:
        return active, False

    job, created = job_service.enqueue(
        db,
        job_type=JobType.CORRELATE_EVENTS.value,
        case_id=testimony.case_id,
        testimony_id=testimony.id,
        payload={"requested_by": access.case_access.user.id, "update_id": update.id},
    )
    db.commit()
    return job, created


def _clear_correlation_rows(db: Session, update_id: str) -> None:
    db.execute(delete(EventRelationship).where(EventRelationship.timeline_update_id == update_id))
    db.execute(delete(Conflict).where(Conflict.timeline_update_id == update_id))
    db.execute(delete(Inference).where(Inference.timeline_update_id == update_id))


def _source_ref(observation: Observation, witness: Witness | None, event: Event) -> dict[str, Any]:
    return {
        "type": "observation",
        "observation_id": observation.id,
        "witness_id": observation.witness_id,
        "witness_identifier": witness.identifier if witness else None,
        "testimony_id": observation.testimony_id,
        "event_id": event.id,
        "excerpt": observation.source_excerpt,
    }


def _rank(class_name: str, features: FeatureSet) -> tuple[int, float]:
    return (_RANK[class_name], features.score)


def _choose_decisions(
    source: dict[str, Any],
    candidates: list[dict[str, Any]],
    decisions: CorrelationDecisions,
) -> list[dict[str, Any]]:
    by_pair = {
        (item.source_event_id, item.candidate_event_id): item for item in decisions.decisions
    }
    choices: list[dict[str, Any]] = []
    for candidate in candidates:
        candidate_payload = candidate["payload"]
        features = candidate["features"]
        decision = by_pair.get((source["id"], candidate_payload["id"]))
        if decision is not None:
            match_class = decision.match_class
            explanation = decision.explanation
        else:
            match_class = deterministic_class(features)
            explanation = _default_explanation(source, candidate_payload, features, match_class)
        match_class, explanation = apply_guardrails(match_class, features, explanation)
        if match_class == "no_match":
            continue
        choices.append(
            {
                "candidate": candidate,
                "match_class": match_class,
                "explanation": explanation,
                "features": features,
            }
        )

    choices.sort(
        key=lambda item: _rank(item["match_class"], item["features"]),
        reverse=True,
    )
    strong = [item for item in choices if item["match_class"] == "strong_match"]
    if len(strong) > 1:
        for extra in strong[1:]:
            extra["match_class"] = "possible_match"
            extra["explanation"] = (
                f"{extra['explanation']} Downgraded because another candidate ranked higher."
            )
    return choices[:3]


def _default_explanation(
    source: dict[str, Any],
    candidate: dict[str, Any],
    features: FeatureSet,
    match_class: str,
) -> str:
    if match_class == "strong_match":
        basis = "shared actors, objects, action or location with compatible timing"
    elif match_class == "possible_match":
        basis = "overlapping details, but the accounts are not identical"
    elif match_class == "ambiguous_match":
        basis = "insufficient overlap to establish the same event"
    else:
        basis = "no meaningful overlap"
    return (
        f"Compared '{source['title']}' with '{candidate['title']}' using "
        f"{basis} (score {features.score:.2f})."
    )


def _deterministic_conflict(
    source: dict[str, Any],
    candidate: dict[str, Any],
    source_observation: dict[str, Any],
    candidate_observation: dict[str, Any],
) -> ConflictFinding | None:
    src_action = str(source_observation.get("action") or "")
    cand_action = str(candidate_observation.get("action") or "")
    src_groups = verb_groups(src_action)
    cand_groups = verb_groups(cand_action)
    if "contact" in src_groups and "contact" in cand_groups:
        src_words = {word for word in src_action.lower().split() if len(word) > 2}
        cand_words = {word for word in cand_action.lower().split() if len(word) > 2}
        if src_words != cand_words:
            return ConflictFinding(
                source_event_id=source["id"],
                candidate_event_id=candidate["id"],
                conflict_type="action_conflict",
                description=(
                    "One account describes a physical act using different wording from the "
                    "other. The accounts differ on the action."
                ),
                source_observation_id=source_observation.get("id"),
                candidate_observation_id=candidate_observation.get("id"),
                source_excerpt=source_observation.get("excerpt", ""),
                candidate_excerpt=candidate_observation.get("excerpt", ""),
            )

    src_directions = directions(
        " ".join([src_action, str(source.get("title", "")), str(source.get("summary", ""))])
    )
    cand_directions = directions(
        " ".join([cand_action, str(candidate.get("title", "")), str(candidate.get("summary", ""))])
    )
    if src_directions and cand_directions and src_directions != cand_directions:
        return ConflictFinding(
            source_event_id=source["id"],
            candidate_event_id=candidate["id"],
            conflict_type="direction_conflict",
            description=(
                "One account describes movement in a different direction from the other. "
                "The accounts differ on direction."
            ),
            source_observation_id=source_observation.get("id"),
            candidate_observation_id=candidate_observation.get("id"),
            source_excerpt=source_observation.get("excerpt", ""),
            candidate_excerpt=candidate_observation.get("excerpt", ""),
        )

    return None


def _write_relationship(
    db: Session,
    *,
    update: TimelineUpdate,
    source: dict[str, Any],
    candidate: dict[str, Any],
    match_class: str,
    explanation: str,
    features: FeatureSet,
) -> EventRelationship:
    relationship_type = "related_to" if match_class == "strong_match" else "possibly_same_event"
    upstream = (
        [candidate["upstream_update_id"]] if candidate.get("upstream_update_id") else []
    )
    source_observation = source.get("observation") or {}
    candidate_observation = candidate["payload"].get("observation") or {}
    relationship = EventRelationship(
        case_id=update.case_id,
        source_event_id=source["id"],
        target_event_id=candidate["payload"]["id"],
        relationship_type=relationship_type,
        match_class=match_class,
        confidence="inferred" if match_class != "ambiguous_match" else "uncertain",
        explanation=explanation,
        source_references=[
            {
                "type": "observation",
                "observation_id": source_observation.get("id"),
                "witness_id": source_observation.get("witness_id"),
                "excerpt": source_observation.get("excerpt", ""),
            },
            {
                "type": "observation",
                "observation_id": candidate_observation.get("id"),
                "witness_id": candidate_observation.get("witness_id"),
                "excerpt": candidate_observation.get("excerpt", ""),
            },
        ],
        approval_status=ApprovalStatus.PROPOSED.value,
        timeline_update_id=update.id,
        upstream_update_ids=upstream,
    )
    db.add(relationship)
    return relationship


def _write_conflict(
    db: Session,
    *,
    update: TimelineUpdate,
    source: dict[str, Any],
    candidate: dict[str, Any],
    finding: ConflictFinding,
) -> Conflict:
    source_observation = source.get("observation") or {}
    candidate_observation = candidate["payload"].get("observation") or {}
    source_witness = source_observation.get("witness_id")
    candidate_witness = candidate_observation.get("witness_id")
    upstream = (
        [candidate["upstream_update_id"]] if candidate.get("upstream_update_id") else []
    )
    conflict = Conflict(
        case_id=update.case_id,
        related_event_ids=[source["id"], candidate["payload"]["id"]],
        involved_observation_ids=[
            item
            for item in [
                source_observation.get("id"),
                candidate_observation.get("id"),
            ]
            if item
        ],
        involved_witness_ids=[
            item for item in [source_witness, candidate_witness] if item
        ],
        excerpts=[
            {
                "observation_id": source_observation.get("id"),
                "witness_id": source_witness,
                "witness_identifier": source_observation.get("witness_identifier"),
                "excerpt": source_observation.get("excerpt", ""),
            },
            {
                "observation_id": candidate_observation.get("id"),
                "witness_id": candidate_witness,
                "witness_identifier": candidate_observation.get("witness_identifier"),
                "excerpt": candidate_observation.get("excerpt", ""),
            },
        ],
        conflict_type=finding.conflict_type,
        description=finding.description,
        status="detected",
        approval_status=ApprovalStatus.PROPOSED.value,
        timeline_update_id=update.id,
        upstream_update_ids=upstream,
    )
    db.add(conflict)
    db.add(
        EventRelationship(
            case_id=update.case_id,
            source_event_id=source["id"],
            target_event_id=candidate["payload"]["id"],
            relationship_type="conflicts_with",
            confidence="inferred",
            explanation=finding.description,
            source_references=conflict.excerpts,
            approval_status=ApprovalStatus.PROPOSED.value,
            timeline_update_id=update.id,
            upstream_update_ids=upstream,
        )
    )
    return conflict


def _write_corroboration(
    db: Session,
    *,
    update: TimelineUpdate,
    candidate_event: Event,
    observations: list[Observation],
    source_label: str,
    candidate_label: str,
) -> Inference:
    inference = Inference(
        case_id=update.case_id,
        timeline_update_id=update.id,
        kind="corroboration",
        label="Corroborated",
        source_type="ai_interpretation",
        related_event_ids=[candidate_event.id],
        description=(
            f"{source_label} and {candidate_label} independently describe the same event. "
            "This is a classification, not a finding of fact."
        ),
        supporting_observation_ids=[item.id for item in observations],
        assumptions=["Both witnesses independently described the same event."],
        confidence="inferred",
        status="detected",
        approval_status=ApprovalStatus.PROPOSED.value,
        upstream_update_ids=(
            [candidate_event.timeline_update_id]
            if candidate_event.timeline_update_id
            else []
        ),
    )
    db.add(inference)
    return inference


def run_correlation(db: Session, testimony: Testimony, job: Any) -> TimelineUpdate:
    update = pending_update(db, testimony.id)
    if update is None:
        raise AppError(422, "events_required", "No pending event extraction was found.")
    events = source_events(db, update.id)
    if not events:
        raise AppError(422, "events_required", "No extracted events were found.")

    _clear_correlation_rows(db, update.id)

    source_observations = {
        event.id: _primary_observation(db, event.id) for event in events
    }
    source_witness = testimony.witness
    source_payloads = [
        _event_payload(event, source_observations.get(event.id), source_witness)
        for event in events
    ]
    for index, payload in enumerate(source_payloads):
        payload["context"] = " ".join(
            item["title"]
            for item in source_payloads[max(0, index - 1) : index + 2]
            if item["id"] != payload["id"]
        )

    candidates = _candidate_rows(db, testimony.case_id, testimony.id)
    candidate_context = {
        item["event"].id: item["event"].title for item in candidates
    }
    for item in candidates:
        item["payload"]["context"] = candidate_context.get(item["event"].id, "")

    llm = get_llm()
    relationships = 0
    possible = 0
    conflicts = 0
    corroborated = 0
    attached = 0
    corroborated_keys: set[tuple[str, str]] = set()

    for source in source_payloads:
        prepared_candidates = []
        for item in candidates:
            features = build_features(
                source,
                item["payload"],
                source_context=source.get("context", ""),
                candidate_context=item["payload"].get("context", ""),
            )
            prepared_candidates.append(
                {
                    **item,
                    "features": features,
                    "payload": {
                        **item["payload"],
                        "signals": features.to_dict(),
                    },
                }
            )
        decisions = llm.correlate_events(
            CorrelationRequest(
                source_event=source,
                candidates=[item["payload"] for item in prepared_candidates],
                scenario_key=testimony.scenario_key,
                witness_identifier=testimony.witness.identifier
                if testimony.witness
                else None,
            )
        )
        if not isinstance(decisions, CorrelationDecisions):
            decisions = CorrelationDecisions.model_validate(decisions)
        choices = _choose_decisions(source, prepared_candidates, decisions)
        for choice in choices:
            candidate = choice["candidate"]
            match_class = choice["match_class"]
            _write_relationship(
                db,
                update=update,
                source=source,
                candidate=candidate,
                match_class=match_class,
                explanation=choice["explanation"],
                features=choice["features"],
            )
            relationships += 1
            if match_class != "strong_match":
                possible += 1

            source_obs = source.get("observation") or {}
            candidate_obs = candidate["payload"].get("observation") or {}
            findings = llm.detect_conflicts(
                ConflictDetectionRequest(
                    source_event=source,
                    candidate_event=candidate["payload"],
                    source_observation=source_obs,
                    candidate_observation=candidate_obs,
                    scenario_key=testimony.scenario_key,
                    witness_identifier=testimony.witness.identifier
                    if testimony.witness
                    else None,
                )
            )
            if not isinstance(findings, ConflictFindings):
                findings = ConflictFindings.model_validate(findings)
            if not findings.conflicts:
                fallback = _deterministic_conflict(
                    source, candidate["payload"], source_obs, candidate_obs
                )
                findings = ConflictFindings(
                    conflicts=[fallback] if fallback is not None else []
                )
            for finding in findings.conflicts:
                _write_conflict(
                    db,
                    update=update,
                    source=source,
                    candidate=candidate,
                    finding=finding,
                )
                conflicts += 1

            if match_class == "strong_match":
                attached += 1
                target_event = candidate["event"]
                target_observations = list(
                    db.scalars(
                        select(Observation).where(Observation.event_id == target_event.id)
                    ).all()
                )
                source_observation_id = source_obs.get("id")
                if source_observation_id:
                    source_observation_row = db.get(Observation, source_observation_id)
                    if source_observation_row is not None:
                        target_observations.append(source_observation_row)
                distinct_witnesses = {item.witness_id for item in target_observations}
                key = (update.id, target_event.id)
                if len(distinct_witnesses) >= 2 and key not in corroborated_keys:
                    _write_corroboration(
                        db,
                        update=update,
                        candidate_event=target_event,
                        observations=target_observations,
                        source_label=testimony.witness.identifier
                        if testimony.witness
                        else "The source witness",
                        candidate_label=(
                            candidate["witness"].identifier
                            if candidate.get("witness")
                            else "the other witness"
                        ),
                    )
                    corroborated_keys.add(key)
                    corroborated += 1

    summary = (
        f"Correlation for {testimony.witness.identifier if testimony.witness else 'witness'}: "
        f"{len(events)} events, {relationships} proposed links, {possible} possible matches, "
        f"{conflicts} conflicts, {corroborated} corroborated events."
    )
    update.summary = summary
    update.proposed_changes = {
        **(update.proposed_changes or {}),
        "new_events": len(events),
        "observations_attached": attached,
        "possible_matches": possible,
        "conflicts": conflicts,
        "corroborated": corroborated,
        "correlation_links": relationships,
    }
    update.requires_correlation = False

    audit_service.record(
        db,
        action="correlation.completed",
        target_type="timeline_update",
        target_id=update.id,
        case_id=testimony.case_id,
        user_id=job.payload.get("requested_by"),
        metadata={
            "testimony_id": testimony.id,
            "events": len(events),
            "links": relationships,
            "possible": possible,
            "conflicts": conflicts,
            "corroborated": corroborated,
        },
    )
    db.commit()
    db.refresh(update)
    return update


def invalidate_dependents(db: Session, superseded_update_id: str) -> list[str]:
    """Remove correlation rows that reference an update being superseded.

    Source events and observations are never deleted here.
    """
    affected_updates: set[str] = set()
    for model in (EventRelationship, Conflict, Inference):
        rows = list(db.scalars(select(model)).all())
        for row in rows:
            if superseded_update_id in (row.upstream_update_ids or []):
                if row.timeline_update_id:
                    affected_updates.add(row.timeline_update_id)
                db.delete(row)
    for update_id in affected_updates:
        update = db.get(TimelineUpdate, update_id)
        if update is not None and update.status == TimelineUpdateStatus.PENDING.value:
            update.requires_correlation = True
    return sorted(affected_updates)


def recompute_dependents(update_ids: list[str]) -> None:
    """Queue and run correlation again for updates invalidated by a supersede.

    This runs outside the caller's transaction so the source extraction stays committed.
    """
    from app.db.session import SessionLocal
    from app.workers.jobs import run_job

    for update_id in update_ids:
        with SessionLocal() as db:
            update = db.get(TimelineUpdate, update_id)
            if (
                update is None
                or update.status != TimelineUpdateStatus.PENDING.value
                or not update.requires_correlation
            ):
                continue
            job, created = job_service.enqueue(
                db,
                job_type=JobType.CORRELATE_EVENTS.value,
                case_id=update.case_id,
                testimony_id=update.originating_testimony_id,
                payload={"update_id": update.id, "requested_by": None},
            )
            db.commit()
            if created:
                run_job(job.id)
