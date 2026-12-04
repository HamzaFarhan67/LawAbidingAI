"""Phase 7 acceptance: presentation approval, filtered timeline and read-only roles."""

from tests.conftest import (
    OPERATOR,
    OUTSIDER,
    PNG_BYTES,
    VIEWER,
    add_member,
    auth,
    create_case,
    create_testimony,
    create_witness,
    login,
)

W1_TRANSCRIPT = "Placeholder for shop W001."


# --- Helpers ---------------------------------------------------------------------------


def _prepare_video(client, operator: str, testimony_id: str) -> dict:
    response = client.post(
        f"/api/testimonies/{testimony_id}/analyse", headers=auth(operator)
    )
    assert response.status_code == 202, response.text
    response = client.post(
        f"/api/testimonies/{testimony_id}/scene-specifications",
        headers=auth(operator),
    )
    assert response.status_code == 201, response.text
    response = client.post(
        f"/api/testimonies/{testimony_id}/generate-video", headers=auth(operator)
    )
    assert response.status_code == 202, response.text
    response = client.get(
        f"/api/testimonies/{testimony_id}/generation-status", headers=auth(operator)
    )
    assert response.status_code == 200, response.text
    status = response.json()
    assert status["status"] == "succeeded", status
    return status


def _process_events(client, operator: str, testimony_id: str) -> None:
    extract = client.post(
        f"/api/testimonies/{testimony_id}/extract-events", headers=auth(operator)
    )
    assert extract.status_code == 202, extract.text
    correlate = client.post(
        f"/api/testimonies/{testimony_id}/correlate", headers=auth(operator)
    )
    assert correlate.status_code == 202, correlate.text


def _pending(client, operator: str, case_id: str) -> dict:
    response = client.get(
        f"/api/cases/{case_id}/updates/pending", headers=auth(operator)
    )
    assert response.status_code == 200, response.text
    return response.json()[0]


def _timeline(client, token: str, case_id: str, *, presentation: bool) -> dict:
    response = client.get(
        f"/api/cases/{case_id}/timeline?view=combined"
        f"&include_proposed=false&presentation={'true' if presentation else 'false'}",
        headers=auth(token),
    )
    assert response.status_code == 200, response.text
    return response.json()


def _toggle(client, token: str, asset_id: str, approved: bool):
    return client.patch(
        f"/api/media/{asset_id}/presentation",
        json={"presentation_approved": approved},
        headers=auth(token),
    )


def _scene(client):
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    witness = create_witness(client, operator, case["id"])
    testimony = create_testimony(
        client, operator, witness["id"], W1_TRANSCRIPT, scenario_key="shop-w1"
    )
    return operator, viewer, case, testimony


# --- Tests -----------------------------------------------------------------------------


def test_presentation_toggle_is_operator_only_and_video_only(client) -> None:
    operator, viewer, case, testimony = _scene(client)
    outsider = login(client, OUTSIDER)
    status = _prepare_video(client, operator, testimony["id"])
    asset_id = status["output_asset_id"]

    assert _toggle(client, viewer, asset_id, True).status_code == 403
    assert _toggle(client, outsider, asset_id, True).status_code == 404
    assert (
        client.patch(
            f"/api/media/{asset_id}/presentation",
            json={"presentation_approved": True},
        ).status_code
        == 401
    )

    response = _toggle(client, operator, asset_id, True)
    assert response.status_code == 200, response.text
    assert response.json()["presentation_approved"] is True
    assert response.json()["asset_type"] == "generated_video"

    # Idempotent approval does not error.
    assert _toggle(client, operator, asset_id, True).status_code == 200

    # Reference images are not presentable.
    image = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "reference_image", "usage_role": "environment_reference"},
        files={"file": ("scene.png", PNG_BYTES, "image/png")},
        headers=auth(operator),
    )
    assert image.status_code == 201, image.text
    rejected = _toggle(client, operator, image.json()["id"], True)
    assert rejected.status_code == 422
    assert rejected.json()["detail"]["code"] == "not_presentable"

    # The decision is recorded in the case audit trail.
    audit = client.get(f"/api/cases/{case['id']}/audit", headers=auth(operator))
    assert audit.status_code == 200
    assert "media.presentation_approved" in {item["action"] for item in audit.json()}


def test_presentation_timeline_is_approved_only_and_video_filtered(client) -> None:
    operator, viewer, case, testimony = _scene(client)
    status = _prepare_video(client, operator, testimony["id"])
    _process_events(client, operator, testimony["id"])
    update = _pending(client, operator, case["id"])

    # No approved version yet: presentation mode stays empty even for the operator.
    before = _timeline(client, operator, case["id"], presentation=True)
    assert before["presentation"] is True
    assert before["groups"] == []

    approve = client.post(
        f"/api/updates/{update['id']}/approve", headers=auth(operator)
    )
    assert approve.status_code == 200, approve.text

    approved_only = _timeline(client, viewer, case["id"], presentation=True)
    assert approved_only["groups"]
    assert approved_only["version"]["number"] == 1
    assert approved_only["proposed"] is False
    assert all(group["proposed"] is False for group in approved_only["groups"])
    assert all(group["media"] == [] for group in approved_only["groups"])

    # Unapproved clips never leak into presentation, but the normal timeline shows them.
    normal = _timeline(client, viewer, case["id"], presentation=False)
    assert any(group["media"] for group in normal["groups"])

    assert _toggle(client, operator, status["output_asset_id"], True).status_code == 200
    with_video = _timeline(client, viewer, case["id"], presentation=True)
    media = [asset for group in with_video["groups"] for asset in group["media"]]
    assert media
    assert {asset["id"] for asset in media} == {status["output_asset_id"]}
    assert all(asset["presentation_approved"] for asset in media)
    assert all(asset["asset_type"] == "generated_video" for asset in media)
    assert any(group["has_video"] for group in with_video["groups"])

    assert _toggle(client, operator, status["output_asset_id"], False).status_code == 200
    without_video = _timeline(client, viewer, case["id"], presentation=True)
    assert all(
        asset["id"] != status["output_asset_id"]
        for group in without_video["groups"]
        for asset in group["media"]
    )


def test_presentation_ignores_include_proposed_for_operator(client) -> None:
    operator, _, case, testimony = _scene(client)
    _process_events(client, operator, testimony["id"])
    pending = _pending(client, operator, case["id"])
    assert pending["status"] == "pending"

    response = client.get(
        f"/api/cases/{case['id']}/timeline?view=combined"
        "&include_proposed=true&presentation=true",
        headers=auth(operator),
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["presentation"] is True
    assert body["groups"] == []
    assert body["proposed"] is False


def test_presentation_view_is_readable_by_viewer_without_operator_actions(client) -> None:
    operator, viewer, case, testimony = _scene(client)
    _prepare_video(client, operator, testimony["id"])
    _process_events(client, operator, testimony["id"])
    update = _pending(client, operator, case["id"])
    assert client.post(
        f"/api/updates/{update['id']}/approve", headers=auth(operator)
    ).status_code == 200

    # Viewers can read the presentation timeline but still cannot see pending work
    # or mark clips.
    assert _timeline(client, viewer, case["id"], presentation=True)["groups"]
    pending = client.get(
        f"/api/cases/{case['id']}/updates/pending", headers=auth(viewer)
    )
    assert pending.status_code == 403
    audit = client.get(f"/api/cases/{case['id']}/audit", headers=auth(viewer))
    assert audit.status_code == 403
