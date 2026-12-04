"""Chronological timeline assembly for combined, individual and comparison views."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import ApprovalStatus, AssetType
from app.core.permissions import CaseAccess
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.media_asset import MediaAsset
from app.models.timeline import TimelineVersion
from app.models.witness import Witness
from app.schemas.timeline import (
    TimelineCaseRead,
    TimelineConflictRead,
    TimelineEventRead,
    TimelineGroupRead,
    TimelineInferenceRead,
    TimelineLaneRead,
    TimelineMediaRead,
    TimelineObservationRead,
    TimelineRelationshipRead,
    TimelineResponse,
    TimelineVersionRead,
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


def canonical_event_map(
    events: list[Event], relationships: list[EventRelationship]
) -> dict[str, str]:
    """Collapse strong-match links for display. The database rows stay separate."""
    parent = {event.id: event.id for event in events}

    def find(value: str) -> str:
        while parent[value] != value:
            parent[value] = parent[parent[value]]
            value = parent[value]
        return value

    for relationship in relationships:
        if (
            relationship.match_class == "strong_match"
            and relationship.source_event_id in parent
            and relationship.target_event_id in parent
        ):
            parent[find(relationship.source_event_id)] = find(relationship.target_event_id)
    return {event_id: find(event_id) for event_id in parent}


def current_version(db: Session, case_id: str) -> TimelineVersionRead | None:
    """Latest approved version for the case, or None before the first approval."""
    version = db.scalar(
        select(TimelineVersion)
        .where(TimelineVersion.case_id == case_id)
        .order_by(TimelineVersion.version_number.desc())
        .limit(1)
    )
    if version is None:
        return None
    return TimelineVersionRead(number=version.version_number, approved_at=version.approved_at)


def build_timeline(
    db: Session,
    access: CaseAccess,
    *,
    view: str,
    witness_ids: list[str],
    include_proposed: bool,
    presentation: bool = False,
) -> TimelineResponse:
    case = access.case
    version = current_version(db, case.id)
    # Presentation mode is always approved-only, even for operators.
    preview = include_proposed and access.is_operator and not presentation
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
            version=version,
            proposed=False,
            presentation=presentation,
            view=view,
            lanes=[_lane(witness) for witness in witnesses],
            groups=[],
        )

    relationships = list(
        db.scalars(
            select(EventRelationship).where(
                EventRelationship.case_id == case.id,
                EventRelationship.approval_status.in_(statuses),
            )
        ).all()
    )
    canonical = canonical_event_map(events, relationships)
    event_by_id = {event.id: event for event in events}

    observation_query = select(Observation).where(
        Observation.event_id.in_(event_ids),
        Observation.approval_status.in_(statuses),
    )
    if selected_ids:
        observation_query = observation_query.where(Observation.witness_id.in_(selected_ids))
    observations = list(db.scalars(observation_query).all())

    observations_by_event: dict[str, list[Observation]] = defaultdict(list)
    for observation in observations:
        root = canonical.get(observation.event_id, observation.event_id)
        observations_by_event[root].append(observation)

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
    if presentation:
        # A jury-facing view exposes only clips an operator has explicitly cleared.
        media_assets = [
            asset
            for asset in media_assets
            if asset.asset_type == AssetType.GENERATED_VIDEO.value
            and asset.presentation_approved
        ]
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
        roots = {
            canonical.get(event_id, event_id) for event_id in (conflict.related_event_ids or [])
        }
        for root in roots:
            conflicts_by_event[root].append(conflict)

    inferences = list(
        db.scalars(
            select(Inference).where(
                Inference.case_id == case.id,
                Inference.approval_status.in_(statuses),
            )
        ).all()
    )
    inferences_by_event: dict[str, list[Inference]] = defaultdict(list)
    for inference in inferences:
        for event_id in inference.related_event_ids or []:
            root = canonical.get(event_id, event_id)
            inferences_by_event[root].append(inference)

    relationships_by_event: dict[str, list[EventRelationship]] = defaultdict(list)
    for relationship in relationships:
        source_root = canonical.get(relationship.source_event_id, relationship.source_event_id)
        target_root = canonical.get(relationship.target_event_id, relationship.target_event_id)
        relationships_by_event[source_root].append(relationship)
        if target_root != source_root:
            relationships_by_event[target_root].append(relationship)

    groups: list[TimelineGroupRead] = []
    for root, event_observations in observations_by_event.items():
        event = event_by_id.get(root)
        if event is None:
            event = event_by_id.get(event_observations[0].event_id)
        if event is None:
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
                involved_observation_ids=conflict.involved_observation_ids or [],
                involved_witness_ids=conflict.involved_witness_ids or [],
                excerpts=conflict.excerpts or [],
            )
            for conflict in _dedupe(conflicts_by_event.get(root, []))
        ]
        relationships_read = [
            TimelineRelationshipRead(
                id=relationship.id,
                source_event_id=relationship.source_event_id,
                target_event_id=relationship.target_event_id,
                relationship_type=relationship.relationship_type,
                match_class=relationship.match_class,
                confidence=relationship.confidence,
                explanation=relationship.explanation,
                approval_status=relationship.approval_status,
            )
            for relationship in _dedupe(relationships_by_event.get(root, []))
        ]
        inference_rows = _dedupe(inferences_by_event.get(root, []))
        inferences_read = [
            TimelineInferenceRead(
                id=inference.id,
                kind=inference.kind,
                label=inference.label,
                source_type=inference.source_type,
                description=inference.description,
                supporting_observation_ids=inference.supporting_observation_ids or [],
                assumptions=inference.assumptions or [],
                confidence=inference.confidence,
                approval_status=inference.approval_status,
            )
            for inference in inference_rows
        ]

        observations_read = []
        ordered_observations = sorted(
            event_observations,
            key=lambda item: (
                witness_map[item.witness_id].identifier if item.witness_id in witness_map else ""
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
                    actors=observation.actors or [],
                    objects=observation.objects or [],
                    action=observation.action,
                    temporal_data=observation.temporal_data,
                    spatial_data=observation.spatial_data,
                )
            )

        media_read = [TimelineMediaRead.model_validate(asset) for asset in group_media]
        has_video = any(
            asset.asset_type == AssetType.GENERATED_VIDEO.value for asset in group_media
        )
        proposed = (
            event.approval_status == ApprovalStatus.PROPOSED.value
            or any(
                observation.approval_status == ApprovalStatus.PROPOSED.value
                for observation in event_observations
            )
            or any(
                item.approval_status == ApprovalStatus.PROPOSED.value for item in relationships_read
            )
            or any(item.approval_status == ApprovalStatus.PROPOSED.value for item in conflicts_read)
            or any(
                item.approval_status == ApprovalStatus.PROPOSED.value for item in inferences_read
            )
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
                inferences=inferences_read,
                has_video=has_video,
                has_conflict=bool(conflicts_read),
                corroborated=any(item.kind == "corroboration" for item in inference_rows),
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
        version=version,
        proposed=any(group.proposed for group in groups),
        presentation=presentation,
        view=view,
        lanes=[_lane(witness) for witness in witnesses],
        groups=groups,
    )


def _dedupe(items: list[Any]) -> list[Any]:
    seen: set[str] = set()
    result = []
    for item in items:
        if item.id in seen:
            continue
        seen.add(item.id)
        result.append(item)
    return result


def _lane(witness: Witness) -> TimelineLaneRead:
    return TimelineLaneRead(
        witness_id=witness.id,
        identifier=witness.identifier,
        display_name=witness.display_name,
    )
