"""OpenRouter adapter tests using an in-memory HTTP transport (no network, no spend)."""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.core.config import Settings
from app.providers.llm.base import (
    AnswerContext,
    ClarificationRequest,
    EventExtractionRequest,
    ImageAnalysisRequest,
    SceneSpecificationRequest,
)
from app.providers.llm.base import (
    TestimonyAnalysisRequest as AnalysisRequest,
)
from app.providers.llm.openrouter import OpenRouterLLMProvider, strict_schema
from app.providers.speech.base import SpeechProviderError, SpeechRequest
from app.providers.speech.openrouter import OpenRouterSpeechProvider
from app.providers.video.base import VideoReferenceImage, VideoRequest
from app.providers.video.openrouter import OpenRouterVideoProvider, _prompt
from app.providers.video.subtitles import build_dialogue_srt, build_srt, extract_dialogue
from app.schemas.ai import ClarificationPlan, ImageAnalysis, SceneSpecification
from app.schemas.ai import TestimonyAnalysis as AnalysisModel
from app.schemas.events import ExtractedEvents

ANALYSIS = {
    "scene_ready": True,
    "entities": [],
    "spatial_relationships": [],
    "actions": [],
    "temporal_references": [],
    "witness_viewpoint": None,
    "uncertainties": [],
    "missing_information": [],
}
CLARIFICATION = {"scene_ready": True, "questions": []}
SCENE = {
    "title": "Test scene",
    "summary": "A neutral illustrative test scene.",
    "setting": {
        "value": "a neutral room",
        "source_type": "original_testimony",
        "certainty": "explicit",
        "excerpt": "a neutral room",
    },
    "entities": [],
    "actions": [],
    "temporal": [],
    "spatial": [],
    "uncertainties": [],
    "clarifications": [],
    "notes": [],
}
EVENTS = {
    "events": [
        {
            "sequence": 1,
            "title": "A person enters",
            "summary": "A person entered the room.",
            "actors": ["a person"],
            "objects": ["door"],
            "action": "A person entered.",
            "location": "the room",
            "temporal_data": {
                "kind": "relative",
                "label": "At the start",
                "confidence": "inferred",
            },
            "spatial_data": "The person came through the door.",
            "excerpt": "A person entered.",
            "certainty": "explicit",
            "source_type": "original_testimony",
        }
    ]
}


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        openrouter_api_key="test-key",
        openrouter_base_url="https://openrouter.test/api/v1",
        llm_provider="openrouter",
        llm_model="test/text-model",
        vision_model="test/vision-model",
        speech_provider="openrouter",
        speech_model="test/stt-model",
        speech_fallback_model="test/chat-model",
        video_provider="openrouter",
        video_model="test/video-model",
        video_api_key="test-key",
        speech_api_key="test-key",
    )


def _client(handler) -> httpx.Client:
    return httpx.Client(
        transport=httpx.MockTransport(handler),
        base_url="https://openrouter.test/api/v1",
    )


def _chat_response(content: Any) -> httpx.Response:
    return httpx.Response(
        200,
        json={
            "id": "gen-test",
            "choices": [
                {
                    "message": {
                        "role": "assistant",
                        "content": json.dumps(content) if not isinstance(content, str) else content,
                    },
                    "finish_reason": "stop",
                }
            ],
        },
    )


def test_strict_schema_forces_all_object_fields() -> None:
    schema = strict_schema(AnalysisModel)

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            if node.get("type") == "object" or "properties" in node:
                assert node.get("additionalProperties") is False
                assert set(node.get("required", [])) == set(node.get("properties", {}).keys())
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(schema)


def test_llm_analysis_uses_structured_outputs() -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/v1/chat/completions"
        captured.append(json.loads(request.content))
        return _chat_response(ANALYSIS)

    provider = OpenRouterLLMProvider(_settings(), client=_client(handler))
    result = provider.analyse_testimony(
        AnalysisRequest(transcript="A short account.", witness_identifier="W001")
    )
    assert isinstance(result, AnalysisModel)
    assert captured[0]["model"] == "test/text-model"
    assert captured[0]["response_format"]["type"] == "json_schema"
    assert "A short account." in captured[0]["messages"][1]["content"]


def test_llm_validation_retries_once() -> None:
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        if calls["count"] == 1:
            return _chat_response({"entities": "not-a-list"})
        return _chat_response(ANALYSIS)

    provider = OpenRouterLLMProvider(_settings(), client=_client(handler))
    result = provider.analyse_testimony(
        AnalysisRequest(transcript="A short account.", witness_identifier="W001")
    )
    assert isinstance(result, AnalysisModel)
    assert calls["count"] == 2


def test_llm_clarification_and_scene_contracts() -> None:
    state = {"kind": "clarification"}

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        if state["kind"] == "clarification":
            assert payload["model"] == "test/text-model"
            return _chat_response(CLARIFICATION)
        return _chat_response(SCENE)

    provider = OpenRouterLLMProvider(_settings(), client=_client(handler))
    analysis = AnalysisModel.model_validate(ANALYSIS)
    plan = provider.plan_clarification(
        ClarificationRequest(transcript="A short account.", analysis=analysis)
    )
    assert isinstance(plan, ClarificationPlan)

    state["kind"] = "scene"
    specification = provider.build_scene_specification(
        SceneSpecificationRequest(transcript="A short account.", analysis=analysis)
    )
    assert isinstance(specification, SceneSpecification)


def test_llm_event_extraction_contract() -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content))
        return _chat_response(EVENTS)

    provider = OpenRouterLLMProvider(_settings(), client=_client(handler))
    result = provider.extract_events(
        EventExtractionRequest(
            transcript="A person entered.", witness_identifier="W001"
        )
    )
    assert isinstance(result, ExtractedEvents)
    assert result.events[0].sequence == 1
    assert captured[0]["response_format"]["json_schema"]["name"] == "extracted_events"


def test_scene_and_event_prompts_include_clarification_answers() -> None:
    captured: list[dict[str, Any]] = []
    state = {"kind": "scene"}
    answer = AnswerContext(
        key="directions",
        question="Which way did he go?",
        answer="He went down the path toward the lake.",
        answer_kind="answered",
    )

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content))
        if state["kind"] == "scene":
            return _chat_response(SCENE)
        return _chat_response(EVENTS)

    provider = OpenRouterLLMProvider(_settings(), client=_client(handler))
    analysis = AnalysisModel.model_validate(ANALYSIS)
    provider.build_scene_specification(
        SceneSpecificationRequest(
            transcript="A short account.", analysis=analysis, answers=[answer]
        )
    )
    assert "He went down the path toward the lake." in captured[0]["messages"][1]["content"]

    state["kind"] = "events"
    provider.extract_events(
        EventExtractionRequest(
            transcript="A short account.", analysis=analysis, answers=[answer]
        )
    )
    assert "He went down the path toward the lake." in captured[1]["messages"][1]["content"]


def test_image_analysis_sends_a_data_url_with_the_vision_model() -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content))
        return _chat_response(
            {
                "visible": [
                    {
                        "value": "a stone wall",
                        "source_type": "reference_image",
                        "certainty": "explicit",
                        "excerpt": "Visible in the image.",
                    }
                ],
                "interpretations": [],
                "notes": [],
            }
        )

    provider = OpenRouterLLMProvider(_settings(), client=_client(handler))
    result = provider.analyse_image(
        ImageAnalysisRequest(
            image=b"png-bytes",
            mime_type="image/png",
            usage_role="environment_reference",
            filename="scene.png",
        )
    )
    assert isinstance(result, ImageAnalysis)
    assert captured[0]["model"] == "test/vision-model"
    content = captured[0]["messages"][1]["content"]
    image_part = next(item for item in content if item["type"] == "image_url")
    assert image_part["image_url"]["url"].startswith("data:image/png;base64,")


def test_speech_adapter_sends_base64_audio_and_parses_usage() -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/v1/audio/transcriptions"
        captured.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "text": "Hello from the transcript.",
                "usage": {"seconds": 1.5, "cost": 0.0001},
            },
        )

    provider = OpenRouterSpeechProvider(_settings(), client=_client(handler))
    result = provider.transcribe(
        SpeechRequest(
            audio=b"wav-bytes",
            mime_type="audio/wav",
            filename="statement.wav",
        )
    )
    assert result.text == "Hello from the transcript."
    assert result.duration_seconds == 1.5
    assert captured[0]["model"] == "test/stt-model"
    assert captured[0]["input_audio"]["format"] == "wav"
    assert captured[0]["input_audio"]["data"]


def test_speech_falls_back_to_chat_when_audio_credits_are_missing() -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/v1/audio/transcriptions":
            return httpx.Response(
                402,
                json={"error": {"message": "This request requires purchased credits."}},
            )
        assert request.url.path == "/api/v1/responses"
        captured.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "output": [
                    {
                        "type": "message",
                        "content": [{"type": "output_text", "text": "Fallback transcript."}],
                    }
                ]
            },
        )

    provider = OpenRouterSpeechProvider(_settings(), client=_client(handler))
    result = provider.transcribe(
        SpeechRequest(audio=b"wav-bytes", mime_type="audio/wav", filename="statement.wav")
    )
    assert result.provider == "openrouter_chat"
    assert result.text == "Fallback transcript."
    assert captured[0]["model"] == "test/chat-model"
    content = captured[0]["input"][0]["content"]
    assert any(part["type"] == "input_audio" for part in content)


def test_speech_adapter_surfaces_errors() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(402, json={"error": {"message": "Insufficient credits."}})

    provider = OpenRouterSpeechProvider(_settings(), client=_client(handler))
    with pytest.raises(SpeechProviderError, match="Insufficient credits"):
        provider.transcribe(
            SpeechRequest(audio=b"x", mime_type="audio/wav", filename="statement.wav")
        )


def test_video_adapter_submit_poll_fetch_and_image_reference() -> None:
    captured: list[dict[str, Any]] = []
    state = {"polls": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST":
            assert request.url.path == "/api/v1/videos"
            captured.append(json.loads(request.content))
            return httpx.Response(202, json={"id": "job-1", "status": "pending"})
        if request.url.path.endswith("/content"):
            return httpx.Response(
                200,
                content=b"fake-mp4-bytes",
                headers={"content-type": "video/mp4"},
            )
        state["polls"] += 1
        if state["polls"] == 1:
            return httpx.Response(200, json={"status": "in_progress", "progress": 40})
        return httpx.Response(200, json={"status": "completed"})

    provider = OpenRouterVideoProvider(_settings(), client=_client(handler))
    request = VideoRequest(
        witness_identifier="W001",
        title="Test scene",
        summary="A neutral test scene.",
        setting="a neutral room",
        actions=["a person walks"],
        reference_images=[
            VideoReferenceImage(
                data=b"png-bytes",
                mime_type="image/png",
                filename="scene.png",
                usage_role="environment_reference",
            )
        ],
        parameters={"generation_id": "gen-1", "duration_seconds": 12},
    )
    job_ref = provider.submit(request)
    assert job_ref == "job-1"
    assert captured[0]["duration"] == 12
    assert captured[0]["resolution"] == "720p"
    assert captured[0]["generate_audio"] is False
    assert captured[0]["frame_images"][0]["frame_type"] == "first_frame"
    assert captured[0]["session_id"] == "gen-1"

    poll = provider.poll(job_ref)
    assert poll.status == "running"
    assert poll.progress == 40
    assert state["polls"] == 1

    completed = provider.poll(job_ref)
    assert completed.status == "succeeded"
    assert provider.fetch(job_ref) == b"fake-mp4-bytes"


def test_video_adapter_clamps_duration_to_30() -> None:
    provider = OpenRouterVideoProvider(
        _settings(), client=_client(lambda request: httpx.Response(200))
    )
    request = VideoRequest(
        witness_identifier="W001",
        title="Test scene",
        summary="A neutral test scene.",
        setting="a neutral room",
        parameters={"generation_id": "gen-1", "duration_seconds": 99},
    )
    payload = provider._payload(request, include_image=False)
    assert payload["duration"] == 30


def test_video_prompt_uses_witness_pov_and_includes_scene_detail() -> None:
    request = VideoRequest(
        witness_identifier="W001",
        title="Terrace scene",
        summary="A guest sees Jonas walk down to the lake.",
        setting="a terrace outside a barn at night",
        actions=[
            "the guest steps onto the terrace",
            "Jonas comes out of the barn",
            "Jonas walks down the path",
            "a shout is heard from the lake",
            "the guest books a taxi",
            "the guest waves at Sara",
            "the guest leaves in the taxi",
            "the taxi drives away",
        ],
        entities=["person: Jonas (dark suit; white buttonhole rose; green ribbon)"],
        spatial=["the terrace is directly outside the barn"],
        temporal=["Jonas leaves just after 22:30"],
        uncertainties=["the person who shouted is not identified"],
        notes=["reference images may inform environment only"],
        dialogue=["You promised!"],
    )
    prompt = _prompt(request)
    assert "first-person point of view from the witness's eyes" in prompt
    assert "Do not show the witness" in prompt
    assert "Do not use a third-person" in prompt
    assert "dark suit" in prompt
    assert "the terrace is directly outside the barn" in prompt
    assert "Jonas leaves just after 22:30" in prompt
    assert "the person who shouted is not identified" in prompt
    assert "the taxi drives away" in prompt
    assert prompt.index("Jonas comes out of the barn") < prompt.index(
        "Jonas walks down the path"
    )
    assert "The clip is silent" in prompt
    assert "captions are added in post-production" in prompt
    assert "factual constraints, not as a shot list" in prompt
    assert "Spoken dialogue: You promised!" in prompt


def test_video_prompt_mentions_reference_image_constraints() -> None:
    request = VideoRequest(
        witness_identifier="W001",
        title="Test scene",
        summary="A neutral test scene.",
        setting="a neutral room",
        reference_images=[
            VideoReferenceImage(
                data=b"png-bytes",
                mime_type="image/png",
                filename="scene.png",
                usage_role="environment_reference",
            )
        ],
    )
    prompt = _prompt(request)
    assert "first-frame reference image" in prompt
    assert "environment and geography only" in prompt


def test_build_srt_distributes_cues_across_duration() -> None:
    srt = build_srt(["first cue", "second cue"], 10)
    assert "00:00:00,000" in srt
    assert "00:00:10,000" in srt
    assert "first cue" in srt
    assert "second cue" in srt
    assert build_srt([], 10) == ""


def test_build_srt_merges_cues_for_short_videos() -> None:
    srt = build_srt(["one", "two", "three", "four", "five"], 4)
    assert srt.count("-->") == 2


def test_extract_dialogue_only_returns_direct_quotes() -> None:
    text = (
        "I heard someone shout 'You promised!' down by the lake. "
        "Sara's birthday was in April and Jonas's jacket was dark. "
        'Then she said "Run!" and left.'
    )
    assert extract_dialogue(text) == ["You promised!", "Run!"]


def test_build_dialogue_srt_places_quote_in_matching_action_window() -> None:
    actions = [
        "the witness steps onto the terrace",
        "Jonas walks down the path",
        "a shout of 'You promised!' is heard from the lake",
        "the witness leaves in a taxi",
    ]
    srt = build_dialogue_srt(actions, "", 12)
    assert srt.count("-->") == 1
    assert "\u201cYou promised!\u201d" in srt
    assert "the witness steps onto the terrace" not in srt


def test_build_dialogue_srt_falls_back_to_transcript_quotes() -> None:
    srt = build_dialogue_srt(
        ["the witness waits"],
        "Then she said 'Run!' and left.",
        10,
    )
    assert "\u201cRun!\u201d" in srt
    assert build_dialogue_srt(["no dialogue"], "no dialogue", 10) == ""
