"""Phase 4 acceptance: event extraction and single-witness timeline."""

from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models.timeline import TimelineUpdate
from tests.conftest import (
    OPERATOR,
    VIEWER,
    add_member,
    auth,
    create_case,
    create_testimony,
    create_witness,
    login,
)


def _transcript_testimony(client, token: str, witness_id: str, scenario_key: str) -> dict:
    return create_testimony(
        client,
        token,
        witness_id,
        "Placeholder transcript for fixture-driven extraction.",
        scenario_key=scenario_key,
    )


def _extract(client, token: str, testimony_id: str):
    return client.post(
        f"/api/testimonies/{testimony_id}/extract-events", headers=auth(token)
    )


def _events(client, token: str, testimony_id: str) -> list[dict]:
    response = client.get(
        f"/api/testimonies/{testimony_id}/events", headers=auth(token)
    )
    assert response.status_code == 200, response.text
    return response.json()


def _timeline(
    client,
    token: str,
    case_id: str,
    *,
    view: str = "combined",
    witness_ids: str | None = None,
    include_proposed: bool = True,
) -> dict:
    params = [f"view={view}", f"include_proposed={'true' if include_proposed else 'false'}"]
    if witness_ids:
        params.append(f"witness_ids={witness_ids}")
    response = client.get(
        f"/api/cases/{case_id}/timeline?{'&'.join(params)}", headers=auth(token)
    )
    assert response.status_code == 200, response.text
    return response.json()


def _update_count(testimony_id: str) -> int:
    with SessionLocal() as db:
        return db.scalar(
            select(func.count())
            .select_from(TimelineUpdate)
            .where(TimelineUpdate.originating_testimony_id == testimony_id)
        ) or 0


def test_extraction_creates_events_and_is_idempotent(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = _transcript_testimony(client, token, witness["id"], "shop-w1")

    response = _extract(client, token, testimony["id"])
    assert response.status_code == 202, response.text

    events = _events(client, token, testimony["id"])
    assert len(events) >= 4
    assert all(event["approval_status"] == "proposed" for event in events)
    indexes = [event["chronology_index"] for event in events]
    assert indexes == sorted(indexes)

    first_ids = {event["id"] for event in events}
    assert _extract(client, token, testimony["id"]).status_code == 202
    second_events = _events(client, token, testimony["id"])
    assert {event["id"] for event in second_events} == first_ids
    assert _update_count(testimony["id"]) == 1


def test_transcript_change_supersedes_the_previous_extraction(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = _transcript_testimony(client, token, witness["id"], "shop-w1")
    _extract(client, token, testimony["id"])
    first_ids = {event["id"] for event in _events(client, token, testimony["id"])}

    correction = client.post(
        f"/api/testimonies/{testimony['id']}/transcript-corrections",
        json={"text": "Corrected transcript for re-extraction."},
        headers=auth(token),
    )
    assert correction.status_code == 201

    assert _extract(client, token, testimony["id"]).status_code == 202
    second_events = _events(client, token, testimony["id"])
    second_ids = {event["id"] for event in second_events}
    assert second_ids
    assert not (first_ids & second_ids)
    assert _update_count(testimony["id"]) == 2

    with SessionLocal() as db:
        statuses = db.scalars(
            select(TimelineUpdate.status)
            .where(TimelineUpdate.originating_testimony_id == testimony["id"])
            .order_by(TimelineUpdate.created_at)
        ).all()
    assert set(statuses) == {"superseded", "pending"}


def test_timeline_renders_proposed_groups_for_operator(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = _transcript_testimony(client, token, witness["id"], "shop-w1")
    _extract(client, token, testimony["id"])

    timeline = _timeline(
        client, token, case["id"], view="witness", witness_ids=witness["id"]
    )
    assert timeline["proposed"] is True
    assert len(timeline["lanes"]) == 1
    assert timeline["lanes"][0]["identifier"] == "W001"
    assert len(timeline["groups"]) >= 4

    previous = -1.0
    for group in timeline["groups"]:
        assert group["time_label"]
        assert group["ordering"] in {"established", "uncertain"}
        assert group["event"]["approval_status"] == "proposed"
        assert group["proposed"] is True
        assert group["observations"]
        observation = group["observations"][0]
        assert observation["witness_identifier"] == "W001"
        assert observation["excerpt"]
        assert observation["certainty"]
        assert observation["source_type"] == "original_testimony"
        assert group["chronology_index"] >= previous
        previous = group["chronology_index"]


def test_proposed_events_are_hidden_from_approved_and_viewers(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    witness = create_witness(client, operator, case["id"])
    testimony = _transcript_testimony(client, operator, witness["id"], "shop-w1")
    _extract(client, operator, testimony["id"])

    approved_only = _timeline(
        client, operator, case["id"], include_proposed=False
    )
    assert approved_only["groups"] == []
    assert approved_only["proposed"] is False

    viewer_default = _timeline(
        client, viewer, case["id"], include_proposed=False
    )
    assert viewer_default["groups"] == []

    viewer_preview = _timeline(client, viewer, case["id"], include_proposed=True)
    assert viewer_preview["groups"] == []
    assert viewer_preview["proposed"] is False


def test_multi_witness_lanes_and_individual_filter(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    w1 = create_witness(client, token, case["id"])
    w2 = create_witness(client, token, case["id"])
    t1 = _transcript_testimony(client, token, w1["id"], "shop-w1")
    t2 = _transcript_testimony(client, token, w2["id"], "shop-w2")
    _extract(client, token, t1["id"])
    _extract(client, token, t2["id"])

    combined = _timeline(client, token, case["id"], view="combined")
    assert [lane["identifier"] for lane in combined["lanes"]] == ["W001", "W002"]
    witness_identifiers = {
        observation["witness_identifier"]
        for group in combined["groups"]
        for observation in group["observations"]
    }
    assert witness_identifiers == {"W001", "W002"}

    individual = _timeline(
        client, token, case["id"], view="witness", witness_ids=w1["id"]
    )
    assert [lane["identifier"] for lane in individual["lanes"]] == ["W001"]
    assert individual["groups"]
    assert all(
        observation["witness_identifier"] == "W001"
        for group in individual["groups"]
        for observation in group["observations"]
    )


def test_gallery_fixture_extracts_six_or_more_events(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token, "Riverside Gallery - After-Hours Theft")
    witness = create_witness(client, token, case["id"])
    testimony = _transcript_testimony(client, token, witness["id"], "gallery-w1")
    _extract(client, token, testimony["id"])

    events = _events(client, token, testimony["id"])
    assert len(events) >= 6
    timeline = _timeline(client, token, case["id"], view="combined")
    assert len(timeline["groups"]) == len(events)


def test_extraction_permissions_and_validation(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    witness = create_witness(client, operator, case["id"])
    testimony = _transcript_testimony(client, operator, witness["id"], "shop-w1")

    denied = _extract(client, viewer, testimony["id"])
    assert denied.status_code == 403
    assert denied.json()["detail"]["code"] == "operator_required"

    no_transcript = create_testimony(client, operator, witness["id"])
    invalid = _extract(client, operator, no_transcript["id"])
    assert invalid.status_code == 422
    assert invalid.json()["detail"]["code"] == "transcript_required"

    bad_view = client.get(
        f"/api/cases/{case['id']}/timeline?view=nope", headers=auth(operator)
    )
    assert bad_view.status_code == 422
    assert bad_view.json()["detail"]["code"] == "invalid_timeline_view"


def test_answering_clarification_changes_the_extraction_hash(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = _transcript_testimony(
        client, token, witness["id"], "shop-missing-direction"
    )
    analyse = client.post(
        f"/api/testimonies/{testimony['id']}/analyse", headers=auth(token)
    )
    assert analyse.status_code == 202

    _extract(client, token, testimony["id"])
    first_ids = {event["id"] for event in _events(client, token, testimony["id"])}
    assert first_ids
    assert _update_count(testimony["id"]) == 1

    answer = client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={"answer": "He went straight ahead toward the lake."},
        headers=auth(token),
    )
    assert answer.status_code == 200

    _extract(client, token, testimony["id"])
    second_ids = {event["id"] for event in _events(client, token, testimony["id"])}
    assert second_ids
    assert not (first_ids & second_ids)
    assert _update_count(testimony["id"]) == 2


def test_reference_images_appear_as_event_sources(client) -> None:
    from tests.conftest import PNG_BYTES

    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = _transcript_testimony(client, token, witness["id"], "shop-w1")
    upload = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "reference_image", "usage_role": "environment_reference"},
        files={"file": ("scene.png", PNG_BYTES, "image/png")},
        headers=auth(token),
    )
    assert upload.status_code == 201
    _extract(client, token, testimony["id"])

    timeline = _timeline(client, token, case["id"], view="combined")
    assert timeline["groups"]
    assert any(group["media"] for group in timeline["groups"])
    assert any(group["source_count"] >= 2 for group in timeline["groups"])


def test_unknown_time_events_go_to_the_uncertain_band(client) -> None:
    from app.core.enums import ApprovalStatus
    from app.models.event import Event, Observation

    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(
        client, token, witness["id"], "A short transcript."
    )

    with SessionLocal() as db:
        event = Event(
            case_id=case["id"],
            title="A person is present",
            summary="A person is present but the order is not described.",
            temporal_data={"kind": "unknown", "label": None, "confidence": "unknown"},
            location_data={},
            chronology_index=None,
            approval_status=ApprovalStatus.PROPOSED.value,
        )
        db.add(event)
        db.flush()
        db.add(
            Observation(
                case_id=case["id"],
                event_id=event.id,
                testimony_id=testimony["id"],
                witness_id=witness["id"],
                description="A person is present.",
                source_excerpt="A person is present.",
                source_type="original_testimony",
                certainty="unknown",
                temporal_data={"kind": "unknown", "label": None, "confidence": "unknown"},
                spatial_data={},
                approval_status=ApprovalStatus.PROPOSED.value,
            )
        )
        db.commit()

    timeline = _timeline(client, token, case["id"], view="combined")
    assert len(timeline["groups"]) == 1
    group = timeline["groups"][0]
    assert group["ordering"] == "uncertain"
    assert group["time_label"] == "Time not stated"
