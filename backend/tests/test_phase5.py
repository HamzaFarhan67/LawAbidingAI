"""Phase 5 acceptance: correlation, conflicts, corroboration and comparison."""

from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models.event import Conflict, EventRelationship
from app.models.inference import Inference
from tests.conftest import (
    OPERATOR,
    OUTSIDER,
    VIEWER,
    add_member,
    auth,
    create_case,
    create_testimony,
    create_witness,
    login,
)


def _extract(client, token: str, testimony_id: str):
    response = client.post(
        f"/api/testimonies/{testimony_id}/extract-events", headers=auth(token)
    )
    assert response.status_code == 202, response.text
    return response.json()


def _correlate(client, token: str, testimony_id: str):
    response = client.post(
        f"/api/testimonies/{testimony_id}/correlate", headers=auth(token)
    )
    assert response.status_code == 202, response.text
    return response.json()


def _timeline(client, token: str, case_id: str) -> dict:
    response = client.get(
        f"/api/cases/{case_id}/timeline?view=combined&include_proposed=true",
        headers=auth(token),
    )
    assert response.status_code == 200, response.text
    return response.json()


def _comparison(client, token: str, case_id: str, witness_ids: list[str]) -> dict:
    response = client.get(
        f"/api/cases/{case_id}/comparisons"
        f"?witness_ids={','.join(witness_ids)}&include_proposed=true",
        headers=auth(token),
    )
    assert response.status_code == 200, response.text
    return response.json()


def _two_witness_case(client) -> tuple[str, dict, dict, dict, dict]:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    w1 = create_witness(client, token, case["id"])
    w2 = create_witness(client, token, case["id"])
    t1 = create_testimony(
        client, token, w1["id"], "Placeholder for shop W001.", scenario_key="shop-w1"
    )
    t2 = create_testimony(
        client, token, w2["id"], "Placeholder for shop W002.", scenario_key="shop-w2"
    )
    return token, case, w1, w2, {"w1": t1, "w2": t2}


def test_extraction_persists_structured_event_fields(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(
        client, token, witness["id"], "Placeholder.", scenario_key="shop-w1"
    )
    _extract(client, token, testimony["id"])

    events = client.get(
        f"/api/testimonies/{testimony['id']}/events", headers=auth(token)
    ).json()
    assert events
    first = events[0]
    assert first["actors"]
    assert isinstance(first["objects"], list)
    assert first["action"]


def test_correlation_permissions_and_events_required(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    witness = create_witness(client, operator, case["id"])
    testimony = create_testimony(
        client, operator, witness["id"], "Placeholder.", scenario_key="shop-w1"
    )

    denied = client.post(
        f"/api/testimonies/{testimony['id']}/correlate", headers=auth(viewer)
    )
    assert denied.status_code == 403

    missing = client.post(
        f"/api/testimonies/{testimony['id']}/correlate", headers=auth(operator)
    )
    assert missing.status_code == 422
    assert missing.json()["detail"]["code"] == "events_required"

    _extract(client, operator, testimony["id"])
    accepted = _correlate(client, operator, testimony["id"])
    assert accepted["job_type"] == "correlate_events"


def test_shop_correlation_strong_matches_conflicts_and_corroboration(client) -> None:
    operator, case, w1, w2, testimonies = _two_witness_case(client)
    _extract(client, operator, testimonies["w1"]["id"])
    _extract(client, operator, testimonies["w2"]["id"])
    _correlate(client, operator, testimonies["w2"]["id"])

    timeline = _timeline(client, operator, case["id"])
    groups = timeline["groups"]
    assert len(groups) >= 4

    corroborated = [group for group in groups if group["corroborated"]]
    assert corroborated
    car_group = next(
        group
        for group in corroborated
        if any("car" in observation["title"].lower() for observation in [group["event"]])
    )
    witness_ids = {item["witness_identifier"] for item in car_group["observations"]}
    assert {"W001", "W002"} <= witness_ids
    assert any(
        relationship["match_class"] == "strong_match"
        for relationship in car_group["relationships"]
    )

    conflict_types = {
        conflict["conflict_type"]
        for group in groups
        for conflict in group["conflicts"]
    }
    assert "action_conflict" in conflict_types
    assert "direction_conflict" in conflict_types

    action_conflict = next(
        conflict
        for group in groups
        for conflict in group["conflicts"]
        if conflict["conflict_type"] == "action_conflict"
    )
    assert len(action_conflict["involved_witness_ids"]) == 2
    assert len(action_conflict["excerpts"]) == 2
    assert all(item["excerpt"] for item in action_conflict["excerpts"])


def test_possible_match_keeps_distinct_events(client) -> None:
    operator, case, w1, w2, testimonies = _two_witness_case(client)
    _extract(client, operator, testimonies["w1"]["id"])
    _extract(client, operator, testimonies["w2"]["id"])
    _correlate(client, operator, testimonies["w2"]["id"])

    with SessionLocal() as db:
        possible = db.scalars(
            select(EventRelationship).where(
                EventRelationship.case_id == case["id"],
                EventRelationship.relationship_type == "possibly_same_event",
            )
        ).all()
    assert possible
    assert all(item.source_event_id != item.target_event_id for item in possible)

    timeline = _timeline(client, operator, case["id"])
    possible_ids = {
        (item["source_event_id"], item["target_event_id"])
        for group in timeline["groups"]
        for item in group["relationships"]
        if item["relationship_type"] == "possibly_same_event"
    }
    assert possible_ids


def test_correlation_is_idempotent(client) -> None:
    operator, case, w1, w2, testimonies = _two_witness_case(client)
    _extract(client, operator, testimonies["w1"]["id"])
    _extract(client, operator, testimonies["w2"]["id"])
    _correlate(client, operator, testimonies["w2"]["id"])

    with SessionLocal() as db:
        counts = (
            db.scalar(select(func.count()).select_from(EventRelationship)) or 0,
            db.scalar(select(func.count()).select_from(Conflict)) or 0,
            db.scalar(select(func.count()).select_from(Inference)) or 0,
        )

    _correlate(client, operator, testimonies["w2"]["id"])

    with SessionLocal() as db:
        after = (
            db.scalar(select(func.count()).select_from(EventRelationship)) or 0,
            db.scalar(select(func.count()).select_from(Conflict)) or 0,
            db.scalar(select(func.count()).select_from(Inference)) or 0,
        )
    assert after == counts


def test_comparison_api_cells_possible_matches_and_validation(client) -> None:
    operator, case, w1, w2, testimonies = _two_witness_case(client)
    _extract(client, operator, testimonies["w1"]["id"])
    _extract(client, operator, testimonies["w2"]["id"])
    _correlate(client, operator, testimonies["w2"]["id"])

    comparison = _comparison(client, operator, case["id"], [w1["id"], w2["id"]])
    assert len(comparison["witnesses"]) == 2
    assert comparison["rows"]
    assert any(
        any(cell["state"] == "not_observed" for cell in row["observations"])
        for row in comparison["rows"]
    )
    assert any(row["possible_match"] for row in comparison["rows"])
    assert any(row["corroborated"] for row in comparison["rows"])
    assert any(row["conflicts"] for row in comparison["rows"])

    too_few = client.get(
        f"/api/cases/{case['id']}/comparisons?witness_ids={w1['id']}",
        headers=auth(operator),
    )
    assert too_few.status_code == 422

    outsider = login(client, OUTSIDER)
    not_member = client.get(
        f"/api/cases/{case['id']}/comparisons?witness_ids={w1['id']},{w2['id']}",
        headers=auth(outsider),
    )
    assert not_member.status_code == 404

    viewer = login(client, VIEWER)
    add_member(case["id"], VIEWER[0])
    viewer_comparison = client.get(
        f"/api/cases/{case['id']}/comparisons?witness_ids={w1['id']},{w2['id']}",
        headers=auth(viewer),
    )
    assert viewer_comparison.status_code == 200
    assert viewer_comparison.json()["rows"] == []


def test_enter_exit_and_identity_guardrails() -> None:
    from app.services.correlation_features import (
        FeatureSet,
        apply_guardrails,
        opposite_actions,
    )

    assert opposite_actions(
        "A person got into the car.", "A person got out of the car."
    )
    features = FeatureSet(
        actor_overlap=1.0,
        object_overlap=1.0,
        action_similarity=0.8,
        location_overlap=1.0,
        temporal_compatibility="compatible",
        opposite_actions=True,
    )
    match_class, explanation = apply_guardrails(
        "strong_match", features, "Similar wording."
    )
    assert match_class == "possible_match"
    assert "opposite_action_guardrail" in explanation

    no_identity = FeatureSet(
        actor_overlap=0.0,
        object_overlap=0.0,
        action_similarity=0.9,
        location_overlap=1.0,
        temporal_compatibility="described_order",
    )
    match_class, explanation = apply_guardrails(
        "strong_match", no_identity, "Similar wording."
    )
    assert match_class == "ambiguous_match"
    assert "identity_overlap_guardrail" in explanation


def test_approved_rows_are_not_modified_by_correlation(client) -> None:
    from app.core.enums import ApprovalStatus
    from app.models.event import Event, Observation

    operator, case, w1, w2, testimonies = _two_witness_case(client)
    _extract(client, operator, testimonies["w1"]["id"])
    _extract(client, operator, testimonies["w2"]["id"])

    with SessionLocal() as db:
        for event in db.scalars(
            select(Event).where(
                Event.case_id == case["id"],
                Event.approval_status == ApprovalStatus.PROPOSED.value,
            )
        ).all():
            event.approval_status = ApprovalStatus.APPROVED.value
        for observation in db.scalars(
            select(Observation).where(Observation.case_id == case["id"])
        ).all():
            observation.approval_status = ApprovalStatus.APPROVED.value
        db.commit()
        approved_before = {
            event.id: (event.approval_status, event.title)
            for event in db.scalars(select(Event).where(Event.case_id == case["id"])).all()
        }

    _correlate(client, operator, testimonies["w2"]["id"])

    with SessionLocal() as db:
        approved_after = {
            event.id: (event.approval_status, event.title)
            for event in db.scalars(select(Event).where(Event.case_id == case["id"])).all()
        }
    for event_id, value in approved_before.items():
        assert approved_after[event_id] == value
    assert approved_before
