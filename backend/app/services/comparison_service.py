"""Witness comparison aligned by event."""

from __future__ import annotations

from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import ApprovalStatus
from app.core.errors import AppError
from app.core.permissions import CaseAccess
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.witness import Witness
from app.schemas.comparison import (
    ComparisonCell,
    ComparisonConflict,
    ComparisonResponse,
    ComparisonRow,
    ComparisonWitness,
)
from app.services.timeline_service import time_label


def _canonical_map(events: list[Event], relationships: list[EventRelationship]) -> dict[str, str]:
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


def _cell(witness: Witness, observations: list[Observation]) -> ComparisonCell:
    if not observations:
        return ComparisonCell(
            witness_id=witness.id,
            witness_identifier=witness.identifier,
            state="not_observed",
        )
    observation = observations[0]
    return ComparisonCell(
        witness_id=witness.id,
        witness_identifier=witness.identifier,
        state="observed",
        observation_id=observation.id,
        description=observation.description,
        excerpt=observation.source_excerpt,
        certainty=observation.certainty,
        source_type=observation.source_type,
    )


def build_comparison(
    db: Session,
    access: CaseAccess,
    *,
    witness_ids: list[str],
    include_proposed: bool,
) -> ComparisonResponse:
    unique_ids = list(dict.fromkeys(item for item in witness_ids if item))
    if len(unique_ids) < 2:
        raise AppError(
            422,
            "comparison_requires_two_witnesses",
            "Select at least two witnesses to compare.",
            field="witness_ids",
        )

    witnesses = list(
        db.scalars(
            select(Witness)
            .where(Witness.case_id == access.case.id, Witness.id.in_(unique_ids))
            .order_by(Witness.identifier)
        ).all()
    )
    if len(witnesses) != len(unique_ids):
        raise AppError(404, "witness_not_found", "One or more witnesses are not in this case.")

    preview = include_proposed and access.is_operator
    statuses = {
        ApprovalStatus.APPROVED.value,
        *([ApprovalStatus.PROPOSED.value] if preview else []),
    }

    events = list(
        db.scalars(
            select(Event).where(
                Event.case_id == access.case.id,
                Event.approval_status.in_(statuses),
            )
        ).all()
    )
    event_by_id = {event.id: event for event in events}
    if not events:
        return ComparisonResponse(
            case_id=access.case.id,
            case_title=access.case.title,
            witnesses=[
                ComparisonWitness(
                    id=item.id,
                    identifier=item.identifier,
                    display_name=item.display_name,
                )
                for item in witnesses
            ],
            rows=[],
            include_proposed=preview,
        )

    observations = list(
        db.scalars(
            select(Observation).where(
                Observation.event_id.in_(list(event_by_id)),
                Observation.witness_id.in_(unique_ids),
                Observation.approval_status.in_(statuses),
            )
        ).all()
    )
    observations_by_event: dict[str, list[Observation]] = defaultdict(list)
    for observation in observations:
        observations_by_event[observation.event_id].append(observation)

    relationships = list(
        db.scalars(
            select(EventRelationship).where(
                EventRelationship.case_id == access.case.id,
                EventRelationship.approval_status.in_(statuses),
            )
        ).all()
    )
    canonical = _canonical_map(events, relationships)

    conflicts = list(
        db.scalars(
            select(Conflict).where(
                Conflict.case_id == access.case.id,
                Conflict.approval_status.in_(statuses),
            )
        ).all()
    )
    conflicts_by_event: dict[str, list[Conflict]] = defaultdict(list)
    for conflict in conflicts:
        for event_id in conflict.related_event_ids or []:
            if event_id in canonical:
                conflicts_by_event[canonical[event_id]].append(conflict)

    inferences = list(
        db.scalars(
            select(Inference).where(
                Inference.case_id == access.case.id,
                Inference.approval_status.in_(statuses),
                Inference.kind == "corroboration",
            )
        ).all()
    )
    corroborated_events: dict[str, list[Inference]] = defaultdict(list)
    for inference in inferences:
        for event_id in inference.related_event_ids or []:
            if event_id in canonical:
                corroborated_events[canonical[event_id]].append(inference)

    possible_by_event: dict[str, str] = {}
    for relationship in relationships:
        if relationship.relationship_type == "possibly_same_event":
            possible_by_event[relationship.source_event_id] = relationship.target_event_id
            possible_by_event[relationship.target_event_id] = relationship.source_event_id

    grouped: dict[str, list[Observation]] = defaultdict(list)
    for event_id, items in observations_by_event.items():
        grouped[canonical[event_id]].extend(items)

    rows: list[ComparisonRow] = []
    for canonical_id, items in grouped.items():
        event = event_by_id.get(canonical_id)
        if event is None:
            continue
        cells = [
            _cell(witness, [item for item in items if item.witness_id == witness.id])
            for witness in witnesses
        ]
        conflict_rows = []
        for conflict in conflicts_by_event.get(canonical_id, []):
            conflict_rows.append(
                ComparisonConflict(
                    id=conflict.id,
                    conflict_type=conflict.conflict_type,
                    description=conflict.description,
                    witness_ids=conflict.involved_witness_ids or [],
                    excerpts=conflict.excerpts or [],
                )
            )
        inference_rows = corroborated_events.get(canonical_id, [])
        possible_event = possible_by_event.get(canonical_id)
        rows.append(
            ComparisonRow(
                event_id=canonical_id,
                title=event.title,
                summary=event.summary,
                time_label=time_label(event.temporal_data or {}),
                ordering="established"
                if event.chronology_index is not None
                and str((event.temporal_data or {}).get("kind", "unknown")) != "unknown"
                else "uncertain",
                chronology_index=event.chronology_index,
                proposed=event.approval_status == ApprovalStatus.PROPOSED.value
                or any(
                    item.approval_status == ApprovalStatus.PROPOSED.value for item in items
                ),
                possible_match=possible_event is not None,
                possible_match_event_id=possible_event,
                observations=cells,
                conflicts=conflict_rows,
                corroborated=bool(inference_rows),
                inferences=[
                    {
                        "id": item.id,
                        "label": item.label,
                        "description": item.description,
                        "confidence": item.confidence,
                        "supporting_observation_ids": item.supporting_observation_ids,
                    }
                    for item in inference_rows
                ],
            )
        )

    rows.sort(
        key=lambda row: (
            0 if row.ordering == "established" else 1,
            row.chronology_index if row.chronology_index is not None else 1_000_000,
            row.title,
        )
    )
    # Keep possible-match twins adjacent without reordering the whole result.
    by_id = {row.event_id: row for row in rows}
    ordered: list[ComparisonRow] = []
    placed: set[str] = set()
    for row in rows:
        if row.event_id in placed:
            continue
        ordered.append(row)
        placed.add(row.event_id)
        twin = by_id.get(row.possible_match_event_id or "")
        if twin is not None and twin.event_id not in placed:
            ordered.append(twin)
            placed.add(twin.event_id)

    return ComparisonResponse(
        case_id=access.case.id,
        case_title=access.case.title,
        witnesses=[
            ComparisonWitness(
                id=item.id,
                identifier=item.identifier,
                display_name=item.display_name,
            )
            for item in witnesses
        ],
        rows=ordered,
        include_proposed=preview,
    )
