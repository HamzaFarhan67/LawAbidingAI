"""Operator approval and rejection of proposed timeline updates.

Approval flips the rows an update already staged. It never rebuilds rows from the
manifest, never merges events and never edits a row that is already approved. Approval,
version creation and audit happen in one transaction.
"""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy import select
from sqlalchemy import update as sql_update
from sqlalchemy.orm import Session

from app.core.enums import ApprovalStatus, AssetType, TimelineUpdateStatus
from app.core.errors import AppError
from app.core.permissions import CaseAccess
from app.core.time import utcnow
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.media_asset import MediaAsset
from app.models.testimony import Testimony
from app.models.timeline import TimelineUpdate, TimelineVersion
from app.models.user import User
from app.models.witness import Witness
from app.schemas.approval import (
    UpdateCounts,
    UpdateDetailRead,
    UpdateEventRead,
    UpdateObservationRead,
    UpdateRelationshipRead,
    UpdateSummaryRead,
)
from app.schemas.timeline import (
    TimelineConflictRead,
    TimelineInferenceRead,
    TimelineMediaRead,
)
from app.services import audit_service, timeline_version_service
from app.services.timeline_service import time_label

logger = logging.getLogger(__name__)

# Every staged row type owned by an update. Order is irrelevant inside one transaction.
OWNED_MODELS: tuple[type[Any], ...] = (
    Event,
    Observation,
    EventRelationship,
    Conflict,
    Inference,
)
# Row types that can depend on another witness's pending update.
_DEPENDENT_MODELS: tuple[type[Any], ...] = (EventRelationship, Conflict, Inference)

_PENDING = TimelineUpdateStatus.PENDING.value
_PROPOSED = ApprovalStatus.PROPOSED.value
_MEDIA_TYPES = (AssetType.AUDIO.value, AssetType.REFERENCE_IMAGE.value)

APPROVAL_FAILED_MESSAGE = (
    "The update could not be applied. Nothing was changed and it is still pending. You can retry."
)


# --- Reads -----------------------------------------------------------------------------


def get_update(db: Session, update_id: str) -> TimelineUpdate:
    update = db.get(TimelineUpdate, update_id)
    if update is None:
        raise AppError(404, "update_not_found", "Timeline update not found.")
    return update


def list_pending(db: Session, case_id: str) -> list[TimelineUpdate]:
    return list_updates(db, case_id, _PENDING)


def list_updates(db: Session, case_id: str, status: str | None = None) -> list[TimelineUpdate]:
    query = select(TimelineUpdate).where(TimelineUpdate.case_id == case_id)
    if status is not None:
        valid = {item.value for item in TimelineUpdateStatus}
        if status not in valid:
            raise AppError(
                422,
                "invalid_update_status_filter",
                "Status must be pending, approved, rejected or superseded.",
                field="status",
            )
        query = query.where(TimelineUpdate.status == status)
    return list(
        db.scalars(query.order_by(TimelineUpdate.created_at.desc(), TimelineUpdate.id)).all()
    )


def blocking_upstream_ids(db: Session, update: TimelineUpdate) -> list[str]:
    """Other updates this one depends on that are still pending."""
    upstream: set[str] = set()
    for model in _DEPENDENT_MODELS:
        for ids in db.scalars(
            select(model.upstream_update_ids).where(model.timeline_update_id == update.id)
        ).all():
            upstream.update(ids or [])
    upstream.discard(update.id)
    if not upstream:
        return []
    return sorted(
        db.scalars(
            select(TimelineUpdate.id).where(
                TimelineUpdate.id.in_(upstream), TimelineUpdate.status == _PENDING
            )
        ).all()
    )


def _counts(db: Session, update: TimelineUpdate) -> UpdateCounts:
    changes = update.proposed_changes or {}

    def number(key: str) -> int:
        value = changes.get(key, 0)
        return int(value) if isinstance(value, int | float) else 0

    assets = db.scalars(
        select(MediaAsset.asset_type).where(
            MediaAsset.testimony_id == update.originating_testimony_id
        )
    ).all()
    return UpdateCounts(
        new_events=number("new_events"),
        observations=number("observations"),
        observations_attached=number("observations_attached"),
        possible_matches=number("possible_matches"),
        conflicts=number("conflicts"),
        corroborated=number("corroborated"),
        relationships=number("correlation_links") or number("relationships"),
        videos=sum(1 for item in assets if item == AssetType.GENERATED_VIDEO.value),
        media=sum(1 for item in assets if item in _MEDIA_TYPES),
    )


def _user_names(db: Session, ids: set[str | None]) -> dict[str, str]:
    clean = {item for item in ids if item}
    if not clean:
        return {}
    return {
        row.id: row.name
        for row in db.execute(select(User.id, User.name).where(User.id.in_(clean))).all()
    }


def to_summaries(db: Session, updates: list[TimelineUpdate]) -> list[UpdateSummaryRead]:
    if not updates:
        return []
    names = _user_names(
        db, {item.created_by for item in updates} | {item.reviewed_by for item in updates}
    )
    testimony_ids = {item.originating_testimony_id for item in updates}
    witness_rows = db.execute(
        select(Testimony.id, Witness.id, Witness.identifier)
        .join(Witness, Witness.id == Testimony.witness_id)
        .where(Testimony.id.in_(testimony_ids))
    ).all()
    witness_by_testimony = {row[0]: (row[1], row[2]) for row in witness_rows}
    versions = {
        row.source_update_id: row
        for row in db.scalars(
            select(TimelineVersion).where(
                TimelineVersion.source_update_id.in_([item.id for item in updates])
            )
        ).all()
    }

    result = []
    for item in updates:
        witness_id, witness_identifier = witness_by_testimony.get(
            item.originating_testimony_id, (None, None)
        )
        version = versions.get(item.id)
        result.append(
            UpdateSummaryRead(
                id=item.id,
                case_id=item.case_id,
                originating_testimony_id=item.originating_testimony_id,
                witness_id=witness_id,
                witness_identifier=witness_identifier,
                status=item.status,
                summary=item.summary,
                counts=_counts(db, item),
                requires_correlation=item.requires_correlation,
                created_by=item.created_by,
                created_by_name=names.get(item.created_by or ""),
                created_at=item.created_at,
                reviewed_by=item.reviewed_by,
                reviewed_by_name=names.get(item.reviewed_by or ""),
                reviewed_at=item.reviewed_at,
                review_reason=item.review_reason,
                last_error=item.last_error,
                version_id=version.id if version else None,
                version_number=version.version_number if version else None,
            )
        )
    return result


def to_detail(db: Session, update: TimelineUpdate) -> UpdateDetailRead:
    summary = to_summaries(db, [update])[0]

    events = sorted(
        db.scalars(select(Event).where(Event.timeline_update_id == update.id)).all(),
        key=lambda item: (
            item.chronology_index is None,
            item.chronology_index or 0.0,
            item.created_at,
            item.id,
        ),
    )
    observations = sorted(
        db.scalars(select(Observation).where(Observation.timeline_update_id == update.id)).all(),
        key=lambda item: (item.created_at, item.id),
    )
    relationships = sorted(
        db.scalars(
            select(EventRelationship).where(EventRelationship.timeline_update_id == update.id)
        ).all(),
        key=lambda item: (item.created_at, item.id),
    )
    conflicts = sorted(
        db.scalars(select(Conflict).where(Conflict.timeline_update_id == update.id)).all(),
        key=lambda item: (item.created_at, item.id),
    )
    inferences = sorted(
        db.scalars(select(Inference).where(Inference.timeline_update_id == update.id)).all(),
        key=lambda item: (item.created_at, item.id),
    )
    media = list(
        db.scalars(
            select(MediaAsset)
            .where(
                MediaAsset.testimony_id == update.originating_testimony_id,
                MediaAsset.asset_type.in_([*_MEDIA_TYPES, AssetType.GENERATED_VIDEO.value]),
            )
            .order_by(MediaAsset.uploaded_at, MediaAsset.id)
        ).all()
    )

    referenced_event_ids = {
        event_id
        for item in relationships
        for event_id in (item.source_event_id, item.target_event_id)
    }
    titles = (
        {
            row.id: row.title
            for row in db.execute(
                select(Event.id, Event.title).where(Event.id.in_(referenced_event_ids))
            ).all()
        }
        if referenced_event_ids
        else {}
    )
    witness_ids = {item.witness_id for item in observations}
    witnesses = (
        {
            row.id: row
            for row in db.scalars(select(Witness).where(Witness.id.in_(witness_ids))).all()
        }
        if witness_ids
        else {}
    )

    return UpdateDetailRead(
        **summary.model_dump(),
        blocking_update_ids=blocking_upstream_ids(db, update) if update.status == _PENDING else [],
        events=[
            UpdateEventRead(
                id=item.id,
                title=item.title,
                summary=item.summary,
                actors=item.actors or [],
                objects=item.objects or [],
                action=item.action,
                temporal_data=item.temporal_data or {},
                location_data=item.location_data or {},
                chronology_index=item.chronology_index,
                approval_status=item.approval_status,
                time_label=time_label(item.temporal_data or {}),
            )
            for item in events
        ],
        observations=[
            UpdateObservationRead(
                id=item.id,
                event_id=item.event_id,
                witness_id=item.witness_id,
                witness_identifier=(
                    witnesses[item.witness_id].identifier
                    if item.witness_id in witnesses
                    else "Unknown"
                ),
                witness_display_name=(
                    witnesses[item.witness_id].display_name
                    if item.witness_id in witnesses
                    else None
                ),
                testimony_id=item.testimony_id,
                description=item.description,
                excerpt=item.source_excerpt,
                certainty=item.certainty,
                source_type=item.source_type,
                actors=item.actors or [],
                objects=item.objects or [],
                action=item.action,
                temporal_data=item.temporal_data or {},
                spatial_data=item.spatial_data or {},
            )
            for item in observations
        ],
        relationships=[
            UpdateRelationshipRead(
                id=item.id,
                source_event_id=item.source_event_id,
                target_event_id=item.target_event_id,
                relationship_type=item.relationship_type,
                match_class=item.match_class,
                confidence=item.confidence,
                explanation=item.explanation,
                approval_status=item.approval_status,
                source_event_title=titles.get(item.source_event_id),
                target_event_title=titles.get(item.target_event_id),
                source_references=item.source_references or [],
            )
            for item in relationships
        ],
        conflicts=[
            TimelineConflictRead(
                id=item.id,
                conflict_type=item.conflict_type,
                description=item.description,
                status=item.status,
                approval_status=item.approval_status,
                involved_observation_ids=item.involved_observation_ids or [],
                involved_witness_ids=item.involved_witness_ids or [],
                excerpts=item.excerpts or [],
            )
            for item in conflicts
        ],
        inferences=[TimelineInferenceRead.model_validate(item) for item in inferences],
        media=[TimelineMediaRead.model_validate(item) for item in media],
    )


# --- Decisions -------------------------------------------------------------------------


def _ensure_pending(update: TimelineUpdate) -> None:
    if update.status != _PENDING:
        raise AppError(
            409,
            "invalid_update_status",
            f"This update is already {update.status} and cannot be changed.",
        )


def _flip_owned_rows(db: Session, update_id: str, target: str) -> dict[str, int]:
    flipped: dict[str, int] = {}
    for model in OWNED_MODELS:
        result = db.execute(
            sql_update(model)
            .where(model.timeline_update_id == update_id, model.approval_status == _PROPOSED)
            .values(approval_status=target)
            .execution_options(synchronize_session="fetch")
        )
        flipped[model.__tablename__] = int(result.rowcount or 0)
    return flipped


def _change_summary(update: TimelineUpdate, witness_identifier: str | None) -> str:
    changes = update.proposed_changes or {}
    parts = [
        f"{int(changes.get('new_events', 0) or 0)} new events",
        f"{int(changes.get('observations_attached', 0) or 0)} observations attached",
        f"{int(changes.get('possible_matches', 0) or 0)} possible matches",
        f"{int(changes.get('conflicts', 0) or 0)} conflicts",
        f"{int(changes.get('corroborated', 0) or 0)} corroborated events",
    ]
    label = witness_identifier or "Witness"
    return f"{label}: " + ", ".join(parts) + "."


def _witness_identifier(db: Session, update: TimelineUpdate) -> str | None:
    return db.scalar(
        select(Witness.identifier)
        .join(Testimony, Testimony.witness_id == Witness.id)
        .where(Testimony.id == update.originating_testimony_id)
    )


def _record_failure(db: Session, update_id: str, message: str) -> None:
    try:
        fresh = db.get(TimelineUpdate, update_id)
        if fresh is not None and fresh.status == _PENDING:
            fresh.last_error = message
            db.commit()
    except Exception:  # pragma: no cover - best effort only
        db.rollback()
        logger.exception("Could not record approval failure for update %s", update_id)


def approve(
    db: Session, access: CaseAccess, update: TimelineUpdate
) -> tuple[TimelineUpdate, TimelineVersion]:
    _ensure_pending(update)
    if update.requires_correlation:
        raise AppError(
            409,
            "correlation_required",
            "Run correlation for this testimony before approving its update.",
        )
    blocking = blocking_upstream_ids(db, update)
    if blocking:
        raise AppError(
            409,
            "upstream_update_pending",
            "This update links to another witness's update that has not been approved. "
            "Approve or reject that update first.",
            extra={"blocking_update_ids": blocking},
        )

    update_id = update.id
    actor_id = access.user.id
    now = utcnow()
    try:
        result = db.execute(
            sql_update(TimelineUpdate)
            .where(
                TimelineUpdate.id == update_id,
                TimelineUpdate.status == _PENDING,
                TimelineUpdate.requires_correlation.is_(False),
            )
            .values(
                status=TimelineUpdateStatus.APPROVED.value,
                reviewed_by=actor_id,
                reviewed_at=now,
                requires_correlation=False,
                last_error=None,
            )
            .execution_options(synchronize_session="fetch")
        )
        if result.rowcount != 1:
            # Someone else changed the update between the checks and this statement.
            raise AppError(
                409,
                "invalid_update_status",
                "This update was changed by another request. Reload and try again.",
            )

        flipped = _flip_owned_rows(db, update_id, ApprovalStatus.APPROVED.value)
        witness_identifier = _witness_identifier(db, update)
        number = timeline_version_service.next_version_number(db, update.case_id)
        snapshot = timeline_version_service.build_snapshot(db, access.case)
        version = TimelineVersion(
            case_id=update.case_id,
            version_number=number,
            source_update_id=update_id,
            approved_by=actor_id,
            approved_at=now,
            change_summary=_change_summary(update, witness_identifier),
            snapshot=snapshot.model_dump(mode="json"),
        )
        db.add(version)
        db.flush()

        audit_service.record(
            db,
            action="update.approved",
            target_type="timeline_update",
            target_id=update_id,
            case_id=update.case_id,
            user_id=actor_id,
            metadata={
                "witness_identifier": witness_identifier,
                "version_number": number,
                "rows_approved": flipped,
            },
        )
        audit_service.record(
            db,
            action="version.created",
            target_type="timeline_version",
            target_id=version.id,
            case_id=update.case_id,
            user_id=actor_id,
            metadata={"version_number": number, "source_update_id": update_id},
        )
        db.commit()
    except AppError:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        logger.exception("Approval failed for update %s", update_id)
        _record_failure(db, update_id, APPROVAL_FAILED_MESSAGE)
        raise AppError(500, "approval_failed", APPROVAL_FAILED_MESSAGE) from None

    db.refresh(update)
    db.refresh(version)
    return update, version


def _invalidate_pending_dependents(db: Session, rejected: TimelineUpdate) -> list[str]:
    """Remove proposed correlation rows of other pending updates that cite `rejected`.

    Approved and rejected rows are never touched, so past decisions stay inspectable.
    """
    pending_ids = list(
        db.scalars(
            select(TimelineUpdate.id).where(
                TimelineUpdate.case_id == rejected.case_id,
                TimelineUpdate.status == _PENDING,
                TimelineUpdate.id != rejected.id,
            )
        ).all()
    )
    if not pending_ids:
        return []
    affected: set[str] = set()
    for model in _DEPENDENT_MODELS:
        rows = db.scalars(
            select(model).where(
                model.timeline_update_id.in_(pending_ids),
                model.approval_status == _PROPOSED,
            )
        ).all()
        for row in rows:
            if rejected.id in (row.upstream_update_ids or []):
                affected.add(row.timeline_update_id)
                db.delete(row)
    for update_id in affected:
        dependent = db.get(TimelineUpdate, update_id)
        if dependent is not None:
            dependent.requires_correlation = True
    return sorted(affected)


def reject(
    db: Session, access: CaseAccess, update: TimelineUpdate, reason: str
) -> tuple[TimelineUpdate, list[str]]:
    """Reject a pending update. Returns the dependent update IDs that need recompute."""
    _ensure_pending(update)
    update_id = update.id
    actor_id = access.user.id
    try:
        result = db.execute(
            sql_update(TimelineUpdate)
            .where(TimelineUpdate.id == update_id, TimelineUpdate.status == _PENDING)
            .values(
                status=TimelineUpdateStatus.REJECTED.value,
                review_reason=reason,
                reviewed_by=actor_id,
                reviewed_at=utcnow(),
            )
            .execution_options(synchronize_session="fetch")
        )
        if result.rowcount != 1:
            raise AppError(
                409,
                "invalid_update_status",
                "This update was changed by another request. Reload and try again.",
            )
        flipped = _flip_owned_rows(db, update_id, ApprovalStatus.REJECTED.value)
        affected = _invalidate_pending_dependents(db, update)
        audit_service.record(
            db,
            action="update.rejected",
            target_type="timeline_update",
            target_id=update_id,
            case_id=update.case_id,
            user_id=actor_id,
            metadata={
                "witness_identifier": _witness_identifier(db, update),
                "reason": reason[:500],
                "rows_rejected": flipped,
                "dependents_invalidated": affected,
            },
        )
        db.commit()
    except AppError:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        logger.exception("Rejection failed for update %s", update_id)
        raise AppError(
            500,
            "rejection_failed",
            "The update could not be rejected. Nothing was changed. You can retry.",
        ) from None

    db.refresh(update)
    return update, affected
