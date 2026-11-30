"""Phase 2 acceptance: transcription, analysis, clarification and scene specs."""

import json

import pytest
from sqlalchemy import select

from app.core.enums import JobType
from app.db.session import SessionLocal
from app.models import testimony as testimony_models
from app.models.job import ProcessingJob
from app.providers.mock.scenarios import FIXTURES, resolve_scenario
from app.schemas import ai as ai_schemas
from app.schemas import events as event_schemas
from app.services import job_service
from tests.conftest import (
    OPERATOR,
    PNG_BYTES,
    VIEWER,
    add_member,
    auth,
    create_case,
    create_testimony,
    create_witness,
    login,
    wav_bytes,
)

SHOP_W1_TEXT = (
    "I was standing outside the shop when a dark car pulled up near the entrance. "
    "A man got out and started arguing with another man who was already there. "
    "After a while the first man hit him, then ran off towards the north end of the street."
)


def _png(index: int) -> bytes:
    return PNG_BYTES + bytes([index])


def _upload_audio(client, token: str, testimony_id: str) -> dict:
    response = client.post(
        f"/api/testimonies/{testimony_id}/media",
        data={"asset_type": "audio"},
        files={"file": ("statement.wav", wav_bytes(), "audio/wav")},
        headers=auth(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def _upload_image(
    client,
    token: str,
    testimony_id: str,
    index: int,
    role: str = "environment_reference",
):
    return client.post(
        f"/api/testimonies/{testimony_id}/media",
        data={"asset_type": "reference_image", "usage_role": role},
        files={"file": (f"scene-{index}.png", _png(index), "image/png")},
        headers=auth(token),
    )


def _audio_testimony(client, token: str, scenario_key: str | None = None) -> dict:
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(
        client, token, witness["id"], scenario_key=scenario_key
    )
    _upload_audio(client, token, testimony["id"])
    return testimony


def _transcript_testimony(client, token: str, scenario_key: str | None = None) -> dict:
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    return create_testimony(
        client,
        token,
        witness["id"],
        "Placeholder transcript for fixture-driven analysis.",
        scenario_key=scenario_key,
    )


def _analyse(client, token: str, testimony_id: str) -> None:
    response = client.post(
        f"/api/testimonies/{testimony_id}/analyse", headers=auth(token)
    )
    assert response.status_code == 202, response.text


def _scene_attributes(specification: dict):
    yield specification["setting"]
    for entity in specification.get("entities", []):
        yield entity["label"]
        yield from entity.get("attributes", [])
    for key in ("actions", "temporal", "spatial", "uncertainties", "clarifications"):
        yield from specification.get(key, [])


def test_transcribe_audio_creates_original_transcript(client) -> None:
    token = login(client, OPERATOR)
    testimony = _audio_testimony(client, token)

    response = client.post(
        f"/api/testimonies/{testimony['id']}/transcribe", headers=auth(token)
    )
    assert response.status_code == 202, response.text
    assert response.json()["status"] == "queued"

    refreshed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(token)
    ).json()
    assert refreshed["transcript_status"] == "available"
    assert refreshed["transcript_version"] == 1
    assert refreshed["transcript"] == SHOP_W1_TEXT
    assert refreshed["processing_status"] == "transcribed"
    assert refreshed["transcript_versions"][0]["is_original"] is True
    assert refreshed["transcript_versions"][0]["text"] == SHOP_W1_TEXT

    again = client.post(
        f"/api/testimonies/{testimony['id']}/transcribe", headers=auth(token)
    )
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "transcript_already_present"


def test_failed_transcription_retries_and_succeeds(client) -> None:
    token = login(client, OPERATOR)
    testimony = _audio_testimony(client, token, scenario_key="shop-w1-fail")

    first = client.post(
        f"/api/testimonies/{testimony['id']}/transcribe", headers=auth(token)
    )
    assert first.status_code == 202

    failed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(token)
    ).json()
    assert failed["processing_status"] == "transcription_failed"
    assert failed["error_message"]
    assert failed["original_audio_asset_id"]

    with SessionLocal() as db:
        record = db.get(testimony_models.Testimony, testimony["id"])
        assert record is not None
        record.scenario_key = "shop-w1"
        db.commit()

    retry = client.post(
        f"/api/testimonies/{testimony['id']}/transcribe", headers=auth(token)
    )
    assert retry.status_code == 202

    succeeded = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(token)
    ).json()
    assert succeeded["processing_status"] == "transcribed"
    assert succeeded["transcript"] == SHOP_W1_TEXT

    with SessionLocal() as db:
        job = db.scalar(
            select(ProcessingJob)
            .where(
                ProcessingJob.testimony_id == testimony["id"],
                ProcessingJob.job_type == JobType.TRANSCRIBE.value,
            )
            .order_by(ProcessingJob.created_at.desc())
        )
        assert job is not None
        assert job.status == "succeeded"
        assert job.attempts == 2


def test_rapid_requests_share_one_active_job(client) -> None:
    token = login(client, OPERATOR)
    testimony = _audio_testimony(client, token)

    with SessionLocal() as db:
        first, created_first = job_service.enqueue(
            db,
            job_type=JobType.TRANSCRIBE.value,
            case_id=testimony["case_id"],
            testimony_id=testimony["id"],
        )
        second, created_second = job_service.enqueue(
            db,
            job_type=JobType.TRANSCRIBE.value,
            case_id=testimony["case_id"],
            testimony_id=testimony["id"],
        )
        db.commit()
        assert created_first is True
        assert created_second is False
        assert first.id == second.id


def test_image_upload_roles_and_limits(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token)
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(client, token, witness["id"], "Short account.")

    roles = ["environment_reference", "evidence_reference", "context_reference"]
    for index, role in enumerate(roles):
        response = _upload_image(client, token, testimony["id"], index, role)
        assert response.status_code == 201, response.text
        assert response.json()["asset_metadata"]["usage_role"] == role

    gif = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "reference_image"},
        files={"file": ("clip.gif", b"GIF89a" + b"\x00" * 16, "image/gif")},
        headers=auth(token),
    )
    assert gif.status_code == 422
    assert gif.json()["detail"]["code"] == "invalid_image_file"

    bad_role = _upload_image(client, token, testimony["id"], 50, "not_a_role")
    assert bad_role.status_code == 422
    assert bad_role.json()["detail"]["code"] == "invalid_usage_role"

    for index in range(3, 6):
        response = _upload_image(client, token, testimony["id"], index)
        assert response.status_code == 201, response.text

    over_limit = _upload_image(client, token, testimony["id"], 6)
    assert over_limit.status_code == 422
    assert over_limit.json()["detail"]["code"] == "image_limit_reached"


def test_invalid_analysis_schema_fails_job_readably(client) -> None:
    token = login(client, OPERATOR)
    testimony = _transcript_testimony(client, token, scenario_key="shop-invalid")

    _analyse(client, token, testimony["id"])

    failed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(token)
    ).json()
    assert failed["processing_status"] == "analysis_failed"
    assert failed["error_message"]
    assert "source_type" in failed["error_message"].lower()

    analysis = client.get(
        f"/api/testimonies/{testimony['id']}/analysis", headers=auth(token)
    )
    assert analysis.status_code == 404


def test_clarification_asks_one_question_then_completes(client) -> None:
    token = login(client, OPERATOR)
    testimony = _transcript_testimony(
        client, token, scenario_key="shop-missing-direction"
    )

    _analyse(client, token, testimony["id"])

    state = client.get(
        f"/api/testimonies/{testimony['id']}/clarification", headers=auth(token)
    ).json()
    assert state["status"] == "awaiting"
    assert state["total_count"] == 1
    assert state["answered_count"] == 0
    assert state["current_question"]["key"] == "departure_direction"

    answered = client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={"answer": "He ran towards the north end of the street."},
        headers=auth(token),
    )
    assert answered.status_code == 200, answered.text
    body = answered.json()
    assert body["status"] == "complete"
    assert body["answered_count"] == 1
    assert body["current_question"] is None
    assert body["questions"][0]["answer"]["answer_kind"] == "answered"

    refreshed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(token)
    ).json()
    assert refreshed["processing_status"] == "ready_for_generation"

    again = client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={"answer": "A second answer."},
        headers=auth(token),
    )
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "clarification_complete"

    state_again = client.get(
        f"/api/testimonies/{testimony['id']}/clarification", headers=auth(token)
    ).json()
    assert state_again["total_count"] == 1


def test_unknown_answer_stays_unknown_in_scene_spec(client) -> None:
    token = login(client, OPERATOR)
    testimony = _transcript_testimony(
        client, token, scenario_key="shop-missing-direction"
    )
    _analyse(client, token, testimony["id"])

    response = client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={"answer": "I did not see that."},
        headers=auth(token),
    )
    assert response.status_code == 200, response.text
    assert response.json()["questions"][0]["answer"]["answer_kind"] == "unknown"

    scene = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert scene.status_code == 201, scene.text
    body = scene.json()
    assert body["version"] == 1
    assert body["specification"]["clarifications"][0]["certainty"] == "unknown"
    assert body["specification"]["clarifications"][0]["value"] == "I did not see that."

    for attribute in _scene_attributes(body["specification"]):
        assert attribute["source_type"]
        assert attribute["certainty"]
        if attribute["certainty"] == "explicit":
            assert attribute.get("excerpt")

    repeated = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert repeated.status_code == 201
    assert repeated.json()["id"] == body["id"]
    listing = client.get(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    ).json()
    assert len(listing) == 1


def test_forbidden_questions_are_filtered(client) -> None:
    token = login(client, OPERATOR)
    testimony = _transcript_testimony(client, token, scenario_key="shop-w1-forbidden")

    _analyse(client, token, testimony["id"])

    state = client.get(
        f"/api/testimonies/{testimony['id']}/clarification", headers=auth(token)
    ).json()
    assert state["status"] == "awaiting"
    assert state["total_count"] == 1
    assert state["current_question"]["key"] == "car_orientation"
    lowered = state["current_question"]["text"].lower()
    assert "lying" not in lowered
    assert "why did" not in lowered


def test_scene_spec_requires_clarification_to_be_complete(client) -> None:
    token = login(client, OPERATOR)
    testimony = _transcript_testimony(client, token, scenario_key="shop-w2")
    _analyse(client, token, testimony["id"])

    blocked = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert blocked.status_code == 409
    assert blocked.json()["detail"]["code"] == "clarification_incomplete"

    client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={"answer": "The person in the dark jacket pushed the other one."},
        headers=auth(token),
    )
    scene = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert scene.status_code == 201, scene.text
    clarifications = scene.json()["specification"]["clarifications"]
    assert clarifications[0]["source_type"] == "clarification_response"
    assert clarifications[0]["certainty"] == "explicit"


def test_analysis_with_images_and_sources(client) -> None:
    token = login(client, OPERATOR)
    testimony = _transcript_testimony(client, token, scenario_key="shop-w1")
    upload = _upload_image(client, token, testimony["id"], 9, "environment_reference")
    assert upload.status_code == 201

    _analyse(client, token, testimony["id"])

    scene = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert scene.status_code == 201, scene.text
    references = scene.json()["source_references"]
    assert any(item["type"] == "testimony" for item in references)
    assert any(item["type"] == "reference_image" for item in references)

    analysis = client.get(
        f"/api/testimonies/{testimony['id']}/analysis", headers=auth(token)
    )
    assert analysis.status_code == 200
    assert len(analysis.json()["image_analyses"]) == 1
    assert analysis.json()["image_analyses"][0]["usage_role"] == "environment_reference"


def test_viewer_cannot_process_or_answer(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    testimony = _transcript_testimony(
        client, operator, scenario_key="shop-missing-direction"
    )
    case_id = testimony["case_id"]
    add_member(case_id, VIEWER[0])

    _analyse(client, operator, testimony["id"])

    assert (
        client.post(
            f"/api/testimonies/{testimony['id']}/analyse", headers=auth(viewer)
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/testimonies/{testimony['id']}/clarification/respond",
            json={"answer": "North."},
            headers=auth(viewer),
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/testimonies/{testimony['id']}/scene-specifications",
            headers=auth(viewer),
        ).status_code
        == 403
    )

    # Viewers can still read the analysis and clarification state.
    assert (
        client.get(
            f"/api/testimonies/{testimony['id']}/analysis", headers=auth(viewer)
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/testimonies/{testimony['id']}/clarification", headers=auth(viewer)
        ).status_code
        == 200
    )


@pytest.mark.parametrize("attribute", ["source_type", "certainty"])
def test_scene_attribute_validation_requires_labels(attribute: str) -> None:
    from app.schemas.ai import SceneAttribute

    payload = {
        "value": "a person",
        "source_type": "original_testimony",
        "certainty": "explicit",
        "excerpt": "A person was there.",
    }
    payload.pop(attribute)
    with pytest.raises(ValueError):
        SceneAttribute.model_validate(payload)


def test_reference_image_attributes_may_omit_an_excerpt() -> None:
    from app.schemas.ai import SceneAttribute

    attribute = SceneAttribute.model_validate(
        {
            "value": "a stone wall",
            "source_type": "reference_image",
            "certainty": "explicit",
        }
    )
    assert attribute.excerpt is None


def test_every_mock_fixture_validates() -> None:
    models = {
        "analysis.json": ai_schemas.TestimonyAnalysis,
        "clarification.json": ai_schemas.ClarificationPlan,
        "scene.json": ai_schemas.SceneSpecification,
        "image_analysis.json": ai_schemas.ImageAnalysis,
        "events.json": event_schemas.ExtractedEvents,
    }
    scenarios = [
        path
        for path in FIXTURES.iterdir()
        if path.is_dir() and path.name != "shop-invalid"
    ]
    assert scenarios

    for scenario in scenarios:
        transcript = scenario / "transcript.json"
        if transcript.is_file():
            payload = json.loads(transcript.read_text(encoding="utf-8"))
            assert str(payload.get("text", "")).strip(), scenario.name

        for filename, model in models.items():
            path = scenario / filename
            if not path.is_file():
                continue
            payload = json.loads(path.read_text(encoding="utf-8"))
            model.model_validate(payload)


def test_gallery_scenario_end_to_end(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token, "Riverside Gallery - After-Hours Theft")
    witness = create_witness(client, token, case["id"])
    testimony = create_testimony(
        client,
        token,
        witness["id"],
        "Placeholder transcript for the gallery fixture.",
        scenario_key="gallery-w1",
    )

    _analyse(client, token, testimony["id"])

    state = client.get(
        f"/api/testimonies/{testimony['id']}/clarification", headers=auth(token)
    ).json()
    assert state["status"] == "awaiting"
    assert state["current_question"]["text"] == "In which direction did the men leave the gallery?"

    client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={"answer": "They left through the staff entrance and turned toward the river."},
        headers=auth(token),
    )

    scene = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert scene.status_code == 201, scene.text
    assert "Riverside Gallery" in scene.json()["specification"]["title"]
    assert scene.json()["specification"]["clarifications"][0]["certainty"] == "explicit"


def test_wedding_scenario_auto_resolution() -> None:
    assert (
        resolve_scenario(None, "W004", "Photo 0611 shows the bride's cousins at the bar.")
        == "wedding-w4"
    )
    assert (
        resolve_scenario(None, "W002", "I was the wedding photographer.")
        == "wedding-w2"
    )
    assert (
        resolve_scenario(None, "W001", "I was standing outside the shop.")
        == "shop-w1"
    )
    assert (
        resolve_scenario(None, "W002", "I was across the road from the shop.")
        == "shop-w2"
    )
    assert (
        resolve_scenario("gallery-w1", "W001", "I was the wedding photographer.")
        == "gallery-w1"
    )


def test_wedding_scenario_end_to_end(client) -> None:
    token = login(client, OPERATOR)
    case = create_case(client, token, "For Better, For Worse - The Wikström Wedding")
    witness = create_witness(client, token, case["id"], "Nadia Haddad")
    testimony = create_testimony(
        client,
        token,
        witness["id"],
        "I work with Sara at Mälarsjukhuset. Just after half past ten Jonas went down the path.",
        scenario_key="wedding-w1",
    )

    _analyse(client, token, testimony["id"])

    state = client.get(
        f"/api/testimonies/{testimony['id']}/clarification", headers=auth(token)
    ).json()
    assert state["status"] == "awaiting"
    assert (
        state["current_question"]["text"]
        == "From where you stood on the terrace, how much of the path down "
        "to the jetty could you see?"
    )

    client.post(
        f"/api/testimonies/{testimony['id']}/clarification/respond",
        json={
            "answer": (
                "I could see the lit path down to the jetty, but the shore path along the "
                "water was hidden by the bank."
            )
        },
        headers=auth(token),
    )

    scene = client.post(
        f"/api/testimonies/{testimony['id']}/scene-specifications", headers=auth(token)
    )
    assert scene.status_code == 201, scene.text
    assert "Lövnäs gård terrace" in scene.json()["specification"]["title"]
    assert scene.json()["specification"]["clarifications"][0]["certainty"] == "explicit"
