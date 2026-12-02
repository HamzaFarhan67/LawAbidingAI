"""Timeline version snapshots, listing and diffs.

Snapshots contain approved graph rows and media metadata only. They never include
transcript bodies, file bytes, storage keys or public URLs.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import ApprovalStatus, AssetType
from app.core.errors import AppError
from app.models.case import Case
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.media_asset import MediaAsset
from app.models.timeline import TimelineVersion
from app.models.user import User
from app.models.witness import Witness
from app.schemas.approval import (
    SnapshotCase,
    SnapshotConflict,
    SnapshotCounts,
    SnapshotEvent,
    SnapshotInference,
    SnapshotMedia,
    SnapshotObservation,
    SnapshotRelationship,
    SnapshotWitness,
    TimelineSnapshot,
    VersionDetailRead,
    VersionDiff,
    VersionSummaryRead,
)
from app.services.timeline_service import time_label

_APPROVED = ApprovalStatus.APPROVED.value
_SNAPSHOT_MEDIA = (
    AssetType.AUDIO.value,
    AssetType.REFERENCE_IMAGE.value,
    AssetType.GENERATED_VIDEO.value,
)
_COLLECTIONS = (
    "witnesses",
    "events",
    "observations",
    "relationships",
    "conflicts",
    "inferences",
    "media",
)


def _stable(row: Any) -> tuple[Any, str]:
    return (row.created_at, row.id)


def build_snapshot(db: Session, case: Case) -> TimelineSnapshot:
    """Serialise the case's approved timeline in a deterministic order."""
    witnesses = list(
        db.scalars(
            select(Witness).where(Witness.case_id == case.id).order_by(Witness.identifier)
        ).all()
    )
    witness_map = {witness.id: witness for witness in witnesses}

    events = list(
        db.scalars(
            select(Event).where(Event.case_id == case.id, Event.approval_status == _APPROVED)
        ).all()
    )
    events.sort(
        key=lambda event: (
            event.chronology_index is None,
            event.chronology_index or 0.0,
            event.created_at,
            event.id,
        )
    )
    observations = sorted(
        db.scalars(
            select(Observation).where(
                Observation.case_id == case.id, Observation.approval_status == _APPROVED
            )
        ).all(),
        key=_stable,
    )
    relationships = sorted(
        db.scalars(
            select(EventRelationship).where(
                EventRelationship.case_id == case.id,
                EventRelationship.approval_status == _APPROVED,
            )
        ).all(),
        key=_stable,
    )
    conflicts = sorted(
        db.scalars(
            select(Conflict).where(
                Conflict.case_id == case.id, Conflict.approval_status == _APPROVED
            )
        ).all(),
        key=_stable,
    )
    inferences = sorted(
        db.scalars(
            select(Inference).where(
                Inference.case_id == case.id, Inference.approval_status == _APPROVED
            )
        ).all(),
        key=_stable,
    )

    testimony_ids = sorted({item.testimony_id for item in observations})
    media = (
        list(
            db.scalars(
                select(MediaAsset)
                .where(
                    MediaAsset.case_id == case.id,
                    MediaAsset.testimony_id.in_(testimony_ids),
                    MediaAsset.asset_type.in_(_SNAPSHOT_MEDIA),
                )
                .order_by(MediaAsset.uploaded_at, MediaAsset.id)
            ).all()
        )
        if testimony_ids
        else []
    )

    snapshot = TimelineSnapshot(
        case=SnapshotCase(id=case.id, title=case.title, description=case.description or None),
        witnesses=[SnapshotWitness.model_validate(item) for item in witnesses],
        events=[
            SnapshotEvent(
                id=event.id,
                title=event.title,
                summary=event.summary,
                actors=event.actors or [],
                objects=event.objects or [],
                action=event.action,
                temporal_data=event.temporal_data or {},
                location_data=event.location_data or {},
                chronology_index=event.chronology_index,
                time_label=time_label(event.temporal_data or {}),
                timeline_update_id=event.timeline_update_id,
            )
            for event in events
        ],
        observations=[
            SnapshotObservation(
                id=item.id,
                event_id=item.event_id,
                witness_id=item.witness_id,
                witness_identifier=(
                    witness_map[item.witness_id].identifier
                    if item.witness_id in witness_map
                    else "Unknown"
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
        relationships=[SnapshotRelationship.model_validate(item) for item in relationships],
        conflicts=[
            SnapshotConflict(
                id=item.id,
                conflict_type=item.conflict_type,
                description=item.description,
                status=item.status,
                related_event_ids=item.related_event_ids or [],
                involved_witness_ids=item.involved_witness_ids or [],
                excerpts=item.excerpts or [],
            )
            for item in conflicts
        ],
        inferences=[
            SnapshotInference(
                id=item.id,
                kind=item.kind,
                label=item.label,
                description=item.description,
                related_event_ids=item.related_event_ids or [],
                supporting_observation_ids=item.supporting_observation_ids or [],
                assumptions=item.assumptions or [],
                confidence=item.confidence,
            )
            for item in inferences
        ],
        media=[SnapshotMedia.model_validate(item) for item in media],
    )
    snapshot.counts = SnapshotCounts(
        witnesses=len(snapshot.witnesses),
        events=len(snapshot.events),
        observations=len(snapshot.observations),
        relationships=len(snapshot.relationships),
        conflicts=len(snapshot.conflicts),
        inferences=len(snapshot.inferences),
        media=len(snapshot.media),
        videos=sum(
            1 for item in snapshot.media if item.asset_type == AssetType.GENERATED_VIDEO.value
        ),
    )
    return snapshot


def next_version_number(db: Session, case_id: str) -> int:
    current = db.scalar(
        select(func.max(TimelineVersion.version_number)).where(
            TimelineVersion.case_id == case_id
        )
    )
    return int(current or 0) + 1


def latest_version(db: Session, case_id: str) -> TimelineVersion | None:
    return db.scalar(
        select(TimelineVersion)
        .where(TimelineVersion.case_id == case_id)
        .order_by(TimelineVersion.version_number.desc())
        .limit(1)
    )


def list_versions(db: Session, case_id: str) -> list[TimelineVersion]:
    return list(
        db.scalars(
            select(TimelineVersion)
            .where(TimelineVersion.case_id == case_id)
            .order_by(TimelineVersion.version_number.desc())
        ).all()
    )


def get_version(db: Session, case_id: str, version_id: str) -> TimelineVersion:
    version = db.get(TimelineVersion, version_id)
    if version is None or version.case_id != case_id:
        raise AppError(404, "version_not_found", "Timeline version not found.")
    return version


def _user_names(db: Session, user_ids: set[str]) -> dict[str, str]:
    if not user_ids:
        return {}
    rows = db.execute(select(User.id, User.name).where(User.id.in_(user_ids))).all()
    return {row.id: row.name for row in rows}


def _counts(version: TimelineVersion) -> SnapshotCounts:
    raw = (version.snapshot or {}).get("counts") or {}
    return SnapshotCounts.model_validate(raw)


def to_summaries(db: Session, versions: list[TimelineVersion]) -> list[VersionSummaryRead]:
    names = _user_names(db, {item.approved_by for item in versions if item.approved_by})
    return [
        VersionSummaryRead(
            id=item.id,
            case_id=item.case_id,
            version_number=item.version_number,
            source_update_id=item.source_update_id,
            approved_by=item.approved_by,
            approved_by_name=names.get(item.approved_by) if item.approved_by else None,
            approved_at=item.approved_at,
            change_summary=item.change_summary,
            counts=_counts(item),
        )
        for item in versions
    ]


def diff(previous: TimelineSnapshot | None, current: TimelineSnapshot) -> VersionDiff:
    added: dict[str, list[str]] = {}
    counts_delta: dict[str, int] = {}
    for name in _COLLECTIONS:
        current_ids = [item.id for item in getattr(current, name)]
        previous_ids = {item.id for item in getattr(previous, name)} if previous else set()
        added[name] = [item for item in current_ids if item not in previous_ids]
        counts_delta[name] = len(current_ids) - len(previous_ids)
    return VersionDiff(added=added, counts_delta=counts_delta)


def to_detail(db: Session, version: TimelineVersion) -> VersionDetailRead:
    summary = to_summaries(db, [version])[0]
    snapshot = TimelineSnapshot.model_validate(version.snapshot)
    previous = db.scalar(
        select(TimelineVersion).where(
            TimelineVersion.case_id == version.case_id,
            TimelineVersion.version_number == version.version_number - 1,
        )
    )
    previous_snapshot = (
        TimelineSnapshot.model_validate(previous.snapshot) if previous is not None else None
    )
    version_diff = diff(previous_snapshot, snapshot)
    version_diff.previous_version_number = previous.version_number if previous else None
    return VersionDetailRead(**summary.model_dump(), snapshot=snapshot, diff=version_diff)
