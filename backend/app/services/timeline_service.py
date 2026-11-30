"""Chronological timeline assembly for combined, individual and comparison views."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import (
    ApprovalStatus,
    AssetType,
)
from app.core.permissions import CaseAccess
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.media_asset import MediaAsset
from app.models.witness import Witness
from app.schemas.timeline import (
    TimelineCaseRead,
    TimelineConflictRead,
    TimelineEventRead,
    TimelineGroupRead,
    TimelineLaneRead,
    TimelineMediaRead,
    TimelineObservationRead,
    TimelineRelationshipRead,
    TimelineResponse,
)

_VISIBLE_MEDIA = {
    AssetType.AUDIO.value,
    AssetType.REFERENCE_IMAGE.value,
    AssetType.GENERATED_VIDEO.value,
}


def time_label(temporal_data: dict[str, Any]) -> str:
    label = temporal_data.get("label")
    if isinstance(label, str) and label.strip():
        return label.strip()
    kind = str(temporal_data.get("kind", "unknown"))
    if kind == "relative":
        return "Described order"
    if kind in {"exact", "approximate", "range"}:
        start = temporal_data.get("start")
        if isinstance(start, str) and start.strip():
            return f"Recorded time: {start}"
    return "Time not stated"


def _ordering(temporal_data: dict[str, Any], chronology_index: float | None) -> str:
    if chronology_index is None or str(temporal_data.get("kind", "unknown")) == "unknown":
        return "uncertain"
    return "established"


def build_timeline(
    db: Session,
    access: CaseAccess,
    *,
    view: str,
    witness_ids: list[str],
    include_proposed: bool,
) -> TimelineResponse:
    case = access.case
    preview = include_proposed and access.is_operator
    statuses = {
        ApprovalStatus.APPROVED.value,
        *([ApprovalStatus.PROPOSED.value] if preview else []),
    }

    witnesses = list(
        db.scalars(
            select(Witness).where(Witness.case_id == case.id).order_by(Witness.identifier)
        ).all()
    )
    witness_map = {witness.id: witness for witness in witnesses}

    if view in {"witness", "compare"} and witness_ids:
        selected_ids = set(witness_ids)
        witnesses = [witness for witness in witnesses if witness.id in selected_ids]
    else:
        selected_ids = set()

    events = list(
        db.scalars(
            select(Event).where(
                Event.case_id == case.id,
                Event.approval_status.in_(statuses),
            )
        ).all()
    )
    event_ids = [event.id for event in events]
    if not event_ids:
        return TimelineResponse(
            case=TimelineCaseRead(id=case.id, title=case.title),
            version=None,
            proposed=False,
            view=view,
            lanes=[_lane(witness) for witness in witnesses],
            groups=[],
        )

    observation_query = select(Observation).where(
        Observation.event_id.in_(event_ids),
        Observation.approval_status.in_(statuses),
    )
    if selected_ids:
        observation_query = observation_query.where(
            Observation.witness_id.in_(selected_ids)
        )
    observations = list(db.scalars(observation_query).all())

    observations_by_event: dict[str, list[Observation]] = defaultdict(list)
    for observation in observations:
        observations_by_event[observation.event_id].append(observation)

    testimony_ids = {observation.testimony_id for observation in observations}
    media_assets = (
        list(
            db.scalars(
                select(MediaAsset)
                .where(
                    MediaAsset.testimony_id.in_(testimony_ids),
                    MediaAsset.asset_type.in_(list(_VISIBLE_MEDIA)),
                )
                .order_by(MediaAsset.uploaded_at)
            ).all()
        )
        if testimony_ids
        else []
    )
    media_by_testimony: dict[str, list[MediaAsset]] = defaultdict(list)
    for asset in media_assets:
        if asset.testimony_id:
            media_by_testimony[asset.testimony_id].append(asset)

    conflicts = list(
        db.scalars(
            select(Conflict).where(
                Conflict.case_id == case.id,
                Conflict.approval_status.in_(statuses),
            )
        ).all()
    )
    conflicts_by_event: dict[str, list[Conflict]] = defaultdict(list)
    for conflict in conflicts:
        for event_id in conflict.related_event_ids or []:
            conflicts_by_event[event_id].append(conflict)

    relationships = list(
        db.scalars(
            select(EventRelationship).where(
                EventRelationship.case_id == case.id,
                EventRelationship.approval_status.in_(statuses),
            )
        ).all()
    )
    relationships_by_event: dict[str, list[EventRelationship]] = defaultdict(list)
    for relationship in relationships:
        relationships_by_event[relationship.source_event_id].append(relationship)

    groups: list[TimelineGroupRead] = []
    for event in events:
        event_observations = observations_by_event.get(event.id, [])
        if not event_observations:
            continue

        group_testimony_ids = {item.testimony_id for item in event_observations}
        group_media = [
            asset
            for testimony_id in group_testimony_ids
            for asset in media_by_testimony.get(testimony_id, [])
        ]
        group_media.sort(key=lambda asset: asset.uploaded_at)

        conflicts_read = [
            TimelineConflictRead(
                id=conflict.id,
                conflict_type=conflict.conflict_type,
                description=conflict.description,
                status=conflict.status,
                approval_status=conflict.approval_status,
            )
            for conflict in conflicts_by_event.get(event.id, [])
        ]
        relationships_read = [
            TimelineRelationshipRead(
                id=relationship.id,
                source_event_id=relationship.source_event_id,
                target_event_id=relationship.target_event_id,
                relationship_type=relationship.relationship_type,
                confidence=relationship.confidence,
                explanation=relationship.explanation,
            )
            for relationship in relationships_by_event.get(event.id, [])
        ]

        observations_read = []
        ordered_observations = sorted(
            event_observations,
            key=lambda item: (
                witness_map[item.witness_id].identifier
                if item.witness_id in witness_map
                else ""
            ),
        )
        for observation in ordered_observations:
            witness = witness_map.get(observation.witness_id)
            observations_read.append(
                TimelineObservationRead(
                    id=observation.id,
                    witness_id=observation.witness_id,
                    witness_identifier=witness.identifier if witness else "Unknown",
                    witness_display_name=witness.display_name if witness else None,
                    testimony_id=observation.testimony_id,
                    description=observation.description,
                    excerpt=observation.source_excerpt,
                    certainty=observation.certainty,
                    source_type=observation.source_type,
                    temporal_data=observation.temporal_data,
                    spatial_data=observation.spatial_data,
                )
            )

        media_read = [TimelineMediaRead.model_validate(asset) for asset in group_media]
        has_video = any(
            asset.asset_type == AssetType.GENERATED_VIDEO.value for asset in group_media
        )
        proposed = event.approval_status == ApprovalStatus.PROPOSED.value or any(
            observation.approval_status == ApprovalStatus.PROPOSED.value
            for observation in event_observations
        )
        groups.append(
            TimelineGroupRead(
                chronology_index=event.chronology_index,
                ordering=_ordering(event.temporal_data, event.chronology_index),
                time_label=time_label(event.temporal_data),
                event=TimelineEventRead.model_validate(event),
                observations=observations_read,
                media=media_read,
                conflicts=conflicts_read,
                relationships=relationships_read,
                has_video=has_video,
                has_conflict=bool(conflicts_read),
                source_count=len(observations_read) + len(media_read),
                proposed=proposed,
            )
        )

    def sort_key(group: TimelineGroupRead) -> tuple[int, float, str]:
        established = 0 if group.ordering == "established" else 1
        index = group.chronology_index if group.chronology_index is not None else 1_000_000.0
        return (established, index, group.event.title)

    groups.sort(key=sort_key)
    return TimelineResponse(
        case=TimelineCaseRead(id=case.id, title=case.title),
        version=None,
        proposed=any(group.proposed for group in groups),
        view=view,
        lanes=[_lane(witness) for witness in witnesses],
        groups=groups,
    )


def _lane(witness: Witness) -> TimelineLaneRead:
    return TimelineLaneRead(
        witness_id=witness.id,
        identifier=witness.identifier,
        display_name=witness.display_name,
    )
