"""Phase 6 acceptance: approval, rejection, versions, audit and permissions."""

import json

from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.timeline import TimelineUpdate, TimelineVersion
from app.services import timeline_version_service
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

OWNED = (Event, Observation, EventRelationship, Conflict, Inference)
W1_TRANSCRIPT = "Placeholder for shop W001."


# --- Helpers ---------------------------------------------------------------------------


def _post(client, token: str, path: str, body: dict | None = None):
    return client.post(path, json=body, headers=auth(token))


def _extract(client, token: str, testimony_id: str) -> None:
    response = _post(client, token, f"/api/testimonies/{testimony_id}/extract-events")
    assert response.status_code == 202, response.text


def _correlate(client, token: str, testimony_id: str) -> None:
    response = _post(client, token, f"/api/testimonies/{testimony_id}/correlate")
    assert response.status_code == 202, response.text


def _process(client, token: str, testimony_id: str) -> None:
    _extract(client, token, testimony_id)
    _correlate(client, token, testimony_id)


def _pending_for(client, token: str, case_id: str, testimony_id: str) -> dict:
    response = client.get(f"/api/cases/{case_id}/updates/pending", headers=auth(token))
    assert response.status_code == 200, response.text
    return next(
        item for item in response.json() if item["originating_testimony_id"] == testimony_id
    )


def _approve(client, token: str, update_id: str):
    return _post(client, token, f"/api/updates/{update_id}/approve")


def _reject(client, token: str, update_id: str, reason: str | None = "Not usable."):
    body = {"reason": reason} if reason is not None else {}
    return _post(client, token, f"/api/updates/{update_id}/reject", body)


def _timeline(client, token: str, case_id: str, *, proposed: bool = False) -> dict:
    response = client.get(
        f"/api/cases/{case_id}/timeline?view=combined"
        f"&include_proposed={'true' if proposed else 'false'}",
        headers=auth(token),
    )
    assert response.status_code == 200, response.text
    return response.json()


def _owned_statuses(update_id: str) -> set[str]:
    with SessionLocal() as db:
        statuses: set[str] = set()
        for model in OWNED:
            statuses.update(
                db.scalars(
                    select(model.approval_status).where(model.timeline_update_id == update_id)
                ).all()
            )
        return statuses


def _version_count(case_id: str) -> int:
    with SessionLocal() as db:
        return int(
            db.scalar(
                select(func.count())
                .select_from(TimelineVersion)
                .where(TimelineVersion.case_id == case_id)
            )
            or 0
        )


def _shop_case(client):
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    w1 = create_witness(client, operator, case["id"])
    w2 = create_witness(client, operator, case["id"])
    t1 = create_testimony(client, operator, w1["id"], W1_TRANSCRIPT, scenario_key="shop-w1")
    t2 = create_testimony(
        client, operator, w2["id"], "Placeholder for shop W002.", scenario_key="shop-w2"
    )
    return operator, viewer, case, t1, t2


def _approved_w1(client):
    operator, viewer, case, t1, t2 = _shop_case(client)
    _process(client, operator, t1["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])
    response = _approve(client, operator, u1["id"])
    assert response.status_code == 200, response.text
    return operator, viewer, case, t1, t2, u1, response.json()


# --- Tests -----------------------------------------------------------------------------


def test_pending_update_is_not_in_approved_timeline_and_approval_creates_v1(client) -> None:
    operator, viewer, case, t1, _ = _shop_case(client)
    _process(client, operator, t1["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])
    assert u1["status"] == "pending"
    assert u1["counts"]["new_events"] >= 4
    assert u1["witness_identifier"] == "W001"

    before = _timeline(client, viewer, case["id"])
    assert before["groups"] == []
    assert before["version"] is None
    assert _owned_statuses(u1["id"]) == {"proposed"}

    response = _approve(client, operator, u1["id"])
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["update"]["status"] == "approved"
    assert body["update"]["reviewed_by_name"] == "Test Operator"
    assert body["update"]["version_number"] == 1
    assert body["version"]["version_number"] == 1
    assert body["version"]["counts"]["events"] >= 4
    assert "W001" in body["version"]["change_summary"]

    assert _owned_statuses(u1["id"]) == {"approved"}
    after = _timeline(client, viewer, case["id"])
    assert len(after["groups"]) >= 4
    assert after["version"]["number"] == 1
    assert after["version"]["approved_at"]
    assert not after["proposed"]


def test_duplicate_approval_returns_409_and_creates_no_second_version(client) -> None:
    operator, _, case, _, _, u1, _ = _approved_w1(client)
    again = _approve(client, operator, u1["id"])
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "invalid_update_status"
    assert _version_count(case["id"]) == 1


def test_second_approval_creates_v2_and_v1_snapshot_is_unchanged(client) -> None:
    operator, viewer, case, _, t2, _, first = _approved_w1(client)
    v1_id = first["version"]["id"]
    v1_before = client.get(
        f"/api/cases/{case['id']}/timeline/versions/{v1_id}", headers=auth(viewer)
    ).json()

    _process(client, operator, t2["id"])
    u2 = _pending_for(client, operator, case["id"], t2["id"])
    assert u2["counts"]["conflicts"] >= 2
    second = _approve(client, operator, u2["id"])
    assert second.status_code == 200, second.text
    assert second.json()["version"]["version_number"] == 2

    v1_after = client.get(
        f"/api/cases/{case['id']}/timeline/versions/{v1_id}", headers=auth(viewer)
    ).json()
    assert v1_after["snapshot"] == v1_before["snapshot"]
    assert v1_after["diff"]["previous_version_number"] is None

    versions = client.get(
        f"/api/cases/{case['id']}/timeline/versions", headers=auth(viewer)
    ).json()
    assert [item["version_number"] for item in versions] == [2, 1]

    v2 = client.get(
        f"/api/cases/{case['id']}/timeline/versions/{versions[0]['id']}",
        headers=auth(viewer),
    ).json()
    assert v2["diff"]["previous_version_number"] == 1
    assert v2["diff"]["added"]["events"]
    assert v2["diff"]["added"]["conflicts"]
    assert v2["snapshot"]["counts"]["events"] > v1_after["snapshot"]["counts"]["events"]
    conflict_types = {item["conflict_type"] for item in v2["snapshot"]["conflicts"]}
    assert {"action_conflict", "direction_conflict"} <= conflict_types

    # Snapshots carry excerpts and metadata only: no transcript bodies or storage keys.
    raw = json.dumps(v2["snapshot"])
    assert W1_TRANSCRIPT not in raw
    assert "storage_key" not in raw


def test_rejection_keeps_rows_and_leaves_approved_timeline_unchanged(client) -> None:
    operator, viewer, case, _, t2, _, _ = _approved_w1(client)
    before = _timeline(client, viewer, case["id"])

    _process(client, operator, t2["id"])
    u2 = _pending_for(client, operator, case["id"], t2["id"])
    response = _reject(client, operator, u2["id"], "  Duplicate of an earlier proposal.  ")
    assert response.status_code == 200, response.text
    body = response.json()["update"]
    assert body["status"] == "rejected"
    assert body["review_reason"] == "Duplicate of an earlier proposal."
    assert body["version_number"] is None

    assert _owned_statuses(u2["id"]) == {"rejected"}
    assert _version_count(case["id"]) == 1
    after = _timeline(client, viewer, case["id"])
    assert [g["event"]["id"] for g in after["groups"]] == [
        g["event"]["id"] for g in before["groups"]
    ]
    assert after["version"]["number"] == 1

    detail = client.get(f"/api/updates/{u2['id']}", headers=auth(operator)).json()
    assert detail["events"] and detail["conflicts"]
    assert _approve(client, operator, u2["id"]).status_code == 409
    assert _reject(client, operator, u2["id"]).status_code == 409


def test_rejection_requires_a_reason(client) -> None:
    operator, _, case, t1, _ = _shop_case(client)
    _process(client, operator, t1["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])
    assert _reject(client, operator, u1["id"], "   ").status_code == 422
    assert _reject(client, operator, u1["id"], None).status_code == 422
    assert _owned_statuses(u1["id"]) == {"proposed"}


def test_viewer_and_outsider_cannot_review(client) -> None:
    operator, viewer, case, t1, _ = _shop_case(client)
    outsider = login(client, OUTSIDER)
    _process(client, operator, t1["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])

    for path in (
        f"/api/cases/{case['id']}/updates/pending",
        f"/api/cases/{case['id']}/updates",
        f"/api/updates/{u1['id']}",
        f"/api/cases/{case['id']}/audit",
    ):
        assert client.get(path, headers=auth(viewer)).status_code == 403, path
        assert client.get(path, headers=auth(outsider)).status_code == 404, path
        assert client.get(path).status_code == 401, path

    assert _approve(client, viewer, u1["id"]).status_code == 403
    assert _reject(client, viewer, u1["id"]).status_code == 403
    assert _approve(client, outsider, u1["id"]).status_code == 404
    assert _owned_statuses(u1["id"]) == {"proposed"}

    # Viewers can still read version history.
    assert (
        client.get(
            f"/api/cases/{case['id']}/timeline/versions", headers=auth(viewer)
        ).status_code
        == 200
    )


def test_unknown_status_filter_and_version_scope(client) -> None:
    operator, _, case, _, _, _, first = _approved_w1(client)
    bad = client.get(
        f"/api/cases/{case['id']}/updates?status=done", headers=auth(operator)
    )
    assert bad.status_code == 422
    approved = client.get(
        f"/api/cases/{case['id']}/updates?status=approved", headers=auth(operator)
    ).json()
    assert len(approved) == 1

    other = create_case(client, operator, "Other case")
    missing = client.get(
        f"/api/cases/{other['id']}/timeline/versions/{first['version']['id']}",
        headers=auth(operator),
    )
    assert missing.status_code == 404


def test_upstream_pending_update_blocks_approval(client) -> None:
    operator, _, case, t1, t2 = _shop_case(client)
    _process(client, operator, t1["id"])
    _process(client, operator, t2["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])
    u2 = _pending_for(client, operator, case["id"], t2["id"])

    detail = client.get(f"/api/updates/{u2['id']}", headers=auth(operator)).json()
    assert detail["blocking_update_ids"] == [u1["id"]]

    blocked = _approve(client, operator, u2["id"])
    assert blocked.status_code == 409
    assert blocked.json()["detail"]["code"] == "upstream_update_pending"
    assert blocked.json()["detail"]["blocking_update_ids"] == [u1["id"]]
    assert _version_count(case["id"]) == 0

    assert _approve(client, operator, u1["id"]).status_code == 200
    assert _approve(client, operator, u2["id"]).status_code == 200
    assert _version_count(case["id"]) == 2


def test_requires_correlation_blocks_approval(client) -> None:
    operator, _, case, t1, _ = _shop_case(client)
    _extract(client, operator, t1["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])
    assert u1["requires_correlation"] is True
    response = _approve(client, operator, u1["id"])
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "correlation_required"
    assert _version_count(case["id"]) == 0


def test_failed_approval_rolls_back_and_can_be_retried(client, monkeypatch) -> None:
    operator, _, case, t1, _ = _shop_case(client)
    _process(client, operator, t1["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])

    def boom(*_args, **_kwargs):
        raise RuntimeError("simulated snapshot failure")

    monkeypatch.setattr(timeline_version_service, "build_snapshot", boom)
    failed = _approve(client, operator, u1["id"])
    assert failed.status_code == 500
    assert failed.json()["detail"]["code"] == "approval_failed"
    assert "simulated" not in failed.text

    with SessionLocal() as db:
        update = db.get(TimelineUpdate, u1["id"])
        assert update is not None
        assert update.status == "pending"
        assert update.reviewed_by is None
        assert update.last_error
    assert _owned_statuses(u1["id"]) == {"proposed"}
    assert _version_count(case["id"]) == 0

    monkeypatch.undo()
    retried = _approve(client, operator, u1["id"])
    assert retried.status_code == 200, retried.text
    assert retried.json()["update"]["last_error"] is None
    assert retried.json()["version"]["version_number"] == 1


def test_audit_records_decisions_without_witness_wording(client) -> None:
    operator, _, case, _, t2, u1, _ = _approved_w1(client)
    _process(client, operator, t2["id"])
    u2 = _pending_for(client, operator, case["id"], t2["id"])
    assert _reject(client, operator, u2["id"], "Needs re-recording.").status_code == 200

    response = client.get(f"/api/cases/{case['id']}/audit", headers=auth(operator))
    assert response.status_code == 200
    entries = response.json()
    actions = [item["action"] for item in entries]
    assert {"update.approved", "version.created", "update.rejected"} <= set(actions)
    approved = next(item for item in entries if item["action"] == "update.approved")
    assert approved["target_id"] == u1["id"]
    assert approved["actor_name"] == "Test Operator"
    assert approved["created_at"]
    for item in entries:
        text = json.dumps(item["metadata"])
        assert W1_TRANSCRIPT not in text
        assert "excerpt" not in item["metadata"]

    limited = client.get(
        f"/api/cases/{case['id']}/audit?limit=1", headers=auth(operator)
    ).json()
    assert len(limited) == 1


def test_strong_match_approval_keeps_events_separate_and_timeline_merges(client) -> None:
    operator, viewer, case, _, t2, _, _ = _approved_w1(client)
    _process(client, operator, t2["id"])
    u2 = _pending_for(client, operator, case["id"], t2["id"])
    assert _approve(client, operator, u2["id"]).status_code == 200

    with SessionLocal() as db:
        strong = db.scalars(
            select(EventRelationship).where(
                EventRelationship.case_id == case["id"],
                EventRelationship.match_class == "strong_match",
            )
        ).all()
        assert strong
        for link in strong:
            assert link.approval_status == "approved"
            assert link.source_event_id != link.target_event_id
            source = db.get(Event, link.source_event_id)
            target = db.get(Event, link.target_event_id)
            assert source is not None and target is not None
            assert source.approval_status == target.approval_status == "approved"
            assert source.timeline_update_id != target.timeline_update_id

    timeline = _timeline(client, viewer, case["id"])
    corroborated = [group for group in timeline["groups"] if group["corroborated"]]
    assert corroborated
    for group in corroborated:
        identifiers = {item["witness_identifier"] for item in group["observations"]}
        assert {"W001", "W002"} <= identifiers


def test_rejecting_upstream_recomputes_dependent_update(client) -> None:
    operator, _, case, t1, t2 = _shop_case(client)
    _process(client, operator, t1["id"])
    _process(client, operator, t2["id"])
    u1 = _pending_for(client, operator, case["id"], t1["id"])
    u2 = _pending_for(client, operator, case["id"], t2["id"])

    response = _reject(client, operator, u1["id"], "Recorded against the wrong witness.")
    assert response.status_code == 200, response.text
    assert response.json()["recomputed_update_ids"] == [u2["id"]]

    # The background recompute has run; W002 no longer depends on the rejected update.
    detail = client.get(f"/api/updates/{u2['id']}", headers=auth(operator)).json()
    assert detail["status"] == "pending"
    assert detail["requires_correlation"] is False
    assert detail["blocking_update_ids"] == []
    with SessionLocal() as db:
        for model in (EventRelationship, Conflict, Inference):
            for ids in db.scalars(
                select(model.upstream_update_ids).where(
                    model.timeline_update_id == u2["id"]
                )
            ).all():
                assert u1["id"] not in (ids or [])
    # Rejected rows of W001 are kept.
    assert _owned_statuses(u1["id"]) == {"rejected"}
    assert _approve(client, operator, u2["id"]).status_code == 200
