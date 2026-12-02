"""Phase 3 acceptance: individual illustrative video generation."""

import io

from PIL import Image
from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models import testimony as testimony_models
from app.models.video import VideoGeneration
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


def _png(index: int) -> bytes:
    image = Image.new("RGB", (96, 54), (40 + index, 80, 120))
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    return buffer.getvalue()


def _analyse(client, token: str, testimony_id: str) -> None:
    response = client.post(
        f"/api/testimonies/{testimony_id}/analyse", headers=auth(token)
    )
    assert response.status_code == 202, response.text


def _build_scene(client, token: str, testimony_id: str) -> dict:
    response = client.post(
        f"/api/testimonies/{testimony_id}/scene-specifications", headers=auth(token)
    )
    assert response.status_code == 201, response.text
    return response.json()


def _upload_image(client, token: str, testimony_id: str, index: int) -> None:
    response = client.post(
        f"/api/testimonies/{testimony_id}/media",
        data={"asset_type": "reference_image", "usage_role": "environment_reference"},
        files={"file": (f"scene-{index}.png", _png(index), "image/png")},
        headers=auth(token),
    )
    assert response.status_code == 201, response.text


def _prepare(
    client,
    token: str,
    *,
    scenario_key: str = "shop-w1",
    with_image: bool = False,
) -> dict:
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(
        client,
        token,
        witness["id"],
        "Placeholder transcript for the video fixture.",
        scenario_key=scenario_key,
    )
    if with_image:
        _upload_image(client, token, testimony["id"], 7)
    _analyse(client, token, testimony["id"])
    _build_scene(client, token, testimony["id"])
    return testimony


def _generate(client, token: str, testimony_id: str, **kwargs):
    return client.post(
        f"/api/testimonies/{testimony_id}/generate-video", headers=auth(token), **kwargs
    )


def _status(client, token: str, testimony_id: str) -> dict:
    response = client.get(
        f"/api/testimonies/{testimony_id}/generation-status", headers=auth(token)
    )
    assert response.status_code == 200, response.text
    return response.json()


def _count_generations(testimony_id: str) -> int:
    with SessionLocal() as db:
        return db.scalar(
            select(func.count())
            .select_from(VideoGeneration)
            .where(VideoGeneration.testimony_id == testimony_id)
        ) or 0


def test_video_generation_succeeds_and_links_asset(client) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token)

    response = _generate(
        client, token, testimony["id"], json={"duration_seconds": 12}
    )
    assert response.status_code == 202, response.text
    queued = response.json()
    assert queued["status"] == "queued"
    assert queued["job_id"]
    assert queued["content_url"] is None
    assert queued["parameters"]["duration_seconds"] == 12

    status = _status(client, token, testimony["id"])
    assert status["status"] == "succeeded"
    assert status["attempts"] == 1
    assert status["provider"] == "mock_ffmpeg"
    assert status["parameters"]["duration_seconds"] == 12
    assert status["output_asset_id"]
    assert status["content_url"] == f"/api/media/{status['output_asset_id']}/content"

    asset = client.get(
        f"/api/media/{status['output_asset_id']}", headers=auth(token)
    ).json()
    assert asset["asset_type"] == "generated_video"
    assert asset["mime_type"] == "video/mp4"
    assert asset["source_type"] == "system_generated"
    assert "Illustrative visualisation" in asset["asset_metadata"]["caption"]
    assert asset["asset_metadata"]["scene_specification_id"]
    assert asset["asset_metadata"]["illustrative"] is True

    content = client.get(status["content_url"], headers=auth(token))
    assert content.status_code == 200
    assert content.headers["content-type"] == "video/mp4"
    assert b"ftyp" in content.content[:32]
    assert b"moov" in content.content
    assert len(content.content) > 10_000

    refreshed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(token)
    ).json()
    assert refreshed["processing_status"] == "completed"


def test_duplicate_request_while_active_returns_same_generation(
    client, monkeypatch
) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token)

    monkeypatch.setattr("app.api.routes.video.run_job", lambda job_id: None)

    first = _generate(client, token, testimony["id"])
    second = _generate(client, token, testimony["id"])
    assert first.status_code == 202
    assert second.status_code == 202
    assert first.json()["id"] == second.json()["id"]
    assert second.json()["status"] == "queued"
    assert _count_generations(testimony["id"]) == 1


def test_failure_is_visible_and_retry_can_succeed(client) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token, scenario_key="shop-w1-videofail")

    first = _generate(client, token, testimony["id"])
    assert first.status_code == 202
    failed = _status(client, token, testimony["id"])
    assert failed["status"] == "failed"
    assert failed["attempts"] == 1
    assert failed["error_message"]

    with SessionLocal() as db:
        record = db.get(testimony_models.Testimony, testimony["id"])
        assert record is not None
        record.scenario_key = "shop-w1"
        db.commit()

    retry = _generate(client, token, testimony["id"])
    assert retry.status_code == 202
    succeeded = _status(client, token, testimony["id"])
    assert succeeded["status"] == "succeeded"
    assert succeeded["attempts"] == 2
    assert succeeded["output_asset_id"]


def test_failed_generation_can_be_retried_beyond_the_previous_cap(client) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token, scenario_key="shop-w1-videofail")

    assert _generate(client, token, testimony["id"]).status_code == 202
    assert _status(client, token, testimony["id"])["attempts"] == 1
    assert _generate(client, token, testimony["id"]).status_code == 202
    assert _status(client, token, testimony["id"])["attempts"] == 2

    with SessionLocal() as db:
        record = db.get(testimony_models.Testimony, testimony["id"])
        assert record is not None
        record.scenario_key = "shop-w1"
        db.commit()

    third = _generate(client, token, testimony["id"])
    assert third.status_code == 202
    succeeded = _status(client, token, testimony["id"])
    assert succeeded["status"] == "succeeded"
    assert succeeded["output_asset_id"]


def test_successful_generation_can_be_regenerated(client) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token)

    assert _generate(client, token, testimony["id"]).status_code == 202
    first = _status(client, token, testimony["id"])
    assert first["status"] == "succeeded"

    second_response = _generate(client, token, testimony["id"])
    assert second_response.status_code == 202, second_response.text
    second = _status(client, token, testimony["id"])
    assert second["status"] == "succeeded"
    assert second["output_asset_id"] != first["output_asset_id"]
    assert _count_generations(testimony["id"]) == 2


def test_new_scene_version_creates_a_new_asset_and_keeps_the_old(client) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token)

    assert _generate(client, token, testimony["id"]).status_code == 202
    first = _status(client, token, testimony["id"])
    assert first["status"] == "succeeded"

    _upload_image(client, token, testimony["id"], 8)
    second_scene = _build_scene(client, token, testimony["id"])
    assert second_scene["version"] == 2

    assert _generate(client, token, testimony["id"]).status_code == 202
    second = _status(client, token, testimony["id"])
    assert second["status"] == "succeeded"
    assert second["output_asset_id"] != first["output_asset_id"]

    old_content = client.get(first["content_url"], headers=auth(token))
    new_content = client.get(second["content_url"], headers=auth(token))
    assert old_content.status_code == 200
    assert new_content.status_code == 200
    assert old_content.content != new_content.content

    listing = client.get(
        f"/api/testimonies/{testimony['id']}/video-generations", headers=auth(token)
    ).json()
    assert len(listing) == 2
    assert {item["status"] for item in listing} == {"succeeded"}


def test_generation_requires_a_scene_specification(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(
        client, token, witness["id"], "A short account.", scenario_key="shop-w1"
    )

    response = _generate(client, token, testimony["id"])
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "scene_specification_required"


def test_generation_status_is_404_before_a_request(client) -> None:
    token = login(client, OPERATOR)
    testimony = _prepare(client, token)

    response = client.get(
        f"/api/testimonies/{testimony['id']}/generation-status", headers=auth(token)
    )
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "generation_not_found"


def test_viewer_cannot_generate_but_can_read(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    testimony = _prepare(client, operator)
    add_member(testimony["case_id"], VIEWER[0])

    denied = _generate(client, viewer, testimony["id"])
    assert denied.status_code == 403
    assert denied.json()["detail"]["code"] == "operator_required"

    assert _generate(client, operator, testimony["id"]).status_code == 202
    status = _status(client, viewer, testimony["id"])
    assert status["status"] == "succeeded"
    content = client.get(status["content_url"], headers=auth(viewer))
    assert content.status_code == 200
