"""OpenRouter chat-completions adapter for text and vision operations."""

from __future__ import annotations

import base64
import json
import logging
from typing import Any

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import Settings
from app.providers.llm.base import (
    ClarificationRequest,
    ConflictDetectionRequest,
    CorrelationRequest,
    EventExtractionRequest,
    ImageAnalysisRequest,
    LLMProvider,
    LLMProviderError,
    SceneSpecificationRequest,
    TestimonyAnalysisRequest,
)
from app.providers.llm.prompts import (
    clarification,
    conflicts,
    correlation,
    events,
    extraction,
    image_analysis,
    scene,
)
from app.providers.openrouter_client import api_key, build_client, error_message
from app.schemas.ai import (
    ClarificationPlan,
    ImageAnalysis,
    SceneSpecification,
    TestimonyAnalysis,
)
from app.schemas.correlation import ConflictFindings, CorrelationDecisions
from app.schemas.events import ExtractedEvents

logger = logging.getLogger(__name__)


def strict_schema(model: type[BaseModel]) -> dict[str, Any]:
    """Return a JSON Schema suitable for strict structured outputs."""
    schema = model.model_json_schema()

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            node.pop("default", None)
            if node.get("type") == "object" or "properties" in node:
                properties = node.get("properties")
                node["additionalProperties"] = False
                if isinstance(properties, dict):
                    node["required"] = list(properties.keys())
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(schema)
    return schema


def _content_text(payload: dict[str, Any]) -> str:
    choices = payload.get("choices") or []
    if not choices:
        raise LLMProviderError("The model returned no choices.")
    message = choices[0].get("message") or {}
    content = message.get("content")
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
        content = "".join(parts)
    if isinstance(content, dict):
        content = json.dumps(content)
    if not content:
        finish = choices[0].get("finish_reason") or "unknown"
        raise LLMProviderError(f"The model returned an empty response (finish: {finish}).")
    return str(content).strip()


def _parse_json(text: str) -> Any:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]
        if cleaned.rstrip().endswith("```"):
            cleaned = cleaned.rstrip()[:-3]
    try:
        return json.loads(cleaned)
    except ValueError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start >= 0 and end > start:
            return json.loads(cleaned[start : end + 1])
        raise


class OpenRouterLLMProvider(LLMProvider):
    name = "openrouter"

    def __init__(
        self, settings: Settings, *, client: httpx.Client | None = None
    ) -> None:
        self.settings = settings
        self.model = settings.llm_model
        self.vision_model = settings.vision_model or settings.llm_model
        self._client = client or build_client(
            settings, api_key(settings, settings.llm_api_key)
        )

    def _post(self, payload: dict[str, Any]) -> dict[str, Any]:
        response = self._client.post("/chat/completions", json=payload)
        if response.status_code in (400, 422) and "response_format" in payload:
            logger.warning(
                "Structured output rejected by OpenRouter; retrying without response_format"
            )
            fallback = dict(payload)
            fallback.pop("response_format", None)
            response = self._client.post("/chat/completions", json=fallback)
        if response.status_code >= 400:
            raise LLMProviderError(
                f"OpenRouter chat completion failed ({response.status_code}): "
                f"{error_message(response)}"
            )
        try:
            return response.json()
        except ValueError as exc:
            raise LLMProviderError("OpenRouter returned an unreadable response.") from exc

    def _complete_json(
        self,
        *,
        model: str,
        messages: list[dict[str, Any]],
        schema_model: type[BaseModel],
        schema_name: str,
        max_tokens: int,
    ) -> BaseModel:
        if not model:
            raise LLMProviderError("No OpenRouter model is configured for this operation.")
        schema = strict_schema(schema_model)
        instruction = {
            "role": "user",
            "content": (
                "Return only a JSON object matching this JSON Schema. "
                "Do not wrap it in prose or code fences.\n"
                f"{json.dumps(schema, ensure_ascii=False)}"
            ),
        }
        payload: dict[str, Any] = {
            "model": model,
            "messages": [*messages, instruction],
            "temperature": 0.1,
            "max_tokens": max_tokens,
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": schema_name,
                    "strict": True,
                    "schema": schema,
                },
            },
            "plugins": [{"id": "response-healing"}],
        }

        content = _content_text(self._post(payload))
        try:
            return schema_model.model_validate(_parse_json(content))
        except (ValueError, ValidationError) as first_error:
            logger.warning(
                "OpenRouter output failed validation; retrying once: %s",
                str(first_error)[:300],
            )
            repair_messages = [
                *payload["messages"],
                {"role": "assistant", "content": content[:6000]},
                {
                    "role": "user",
                    "content": (
                        "Your previous answer failed validation: "
                        f"{str(first_error)[:1200]}. "
                        "Return only corrected JSON that matches the schema."
                    ),
                },
            ]
            repair_payload = dict(payload)
            repair_payload["messages"] = repair_messages
            repaired = _content_text(self._post(repair_payload))
            try:
                return schema_model.model_validate(_parse_json(repaired))
            except (ValueError, ValidationError) as second_error:
                raise LLMProviderError(
                    "The model returned JSON that failed validation: "
                    f"{str(second_error)[:800]}"
                ) from second_error

    def analyse_testimony(self, request: TestimonyAnalysisRequest) -> TestimonyAnalysis:
        messages = [
            {"role": "system", "content": extraction.SYSTEM},
            {
                "role": "user",
                "content": extraction.build_prompt(
                    request.transcript, request.witness_identifier
                ),
            },
        ]
        result = self._complete_json(
            model=self.model,
            messages=messages,
            schema_model=TestimonyAnalysis,
            schema_name="testimony_analysis",
            max_tokens=8000,
        )
        assert isinstance(result, TestimonyAnalysis)
        return result

    def analyse_image(self, request: ImageAnalysisRequest) -> ImageAnalysis:
        encoded = base64.b64encode(request.image).decode("ascii")
        messages = [
            {"role": "system", "content": image_analysis.SYSTEM},
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": image_analysis.build_prompt(request.usage_role)
                        + f"\n\nFilename: {request.filename}\n"
                        "Describe only visible content. Keep interpretations separate.",
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:{request.mime_type};base64,{encoded}"
                        },
                    },
                ],
            },
        ]
        result = self._complete_json(
            model=self.vision_model,
            messages=messages,
            schema_model=ImageAnalysis,
            schema_name="image_analysis",
            max_tokens=2500,
        )
        assert isinstance(result, ImageAnalysis)
        return result

    def plan_clarification(self, request: ClarificationRequest) -> ClarificationPlan:
        missing = json.dumps(
            [item.model_dump(mode="json") for item in request.analysis.missing_information],
            ensure_ascii=False,
            indent=2,
        )
        prompt = clarification.build_prompt(
            request.transcript, missing, "None"
        ) + (
            "\n\nTestimony analysis:\n"
            + request.analysis.model_dump_json(indent=2)
        )
        messages = [
            {"role": "system", "content": clarification.SYSTEM},
            {"role": "user", "content": prompt},
        ]
        result = self._complete_json(
            model=self.model,
            messages=messages,
            schema_model=ClarificationPlan,
            schema_name="clarification_plan",
            max_tokens=2000,
        )
        assert isinstance(result, ClarificationPlan)
        return result

    def build_scene_specification(
        self, request: SceneSpecificationRequest
    ) -> SceneSpecification:
        answered = "\n".join(
            f"- {answer.key}: {answer.answer} ({answer.answer_kind})"
            for answer in request.answers
        )
        prompt = scene.build_prompt(
            request.transcript, answered, "Reference images may inform environment only."
        ) + (
            "\n\nTestimony analysis:\n"
            + request.analysis.model_dump_json(indent=2)
        )
        messages = [
            {"role": "system", "content": scene.SYSTEM},
            {"role": "user", "content": prompt},
        ]
        result = self._complete_json(
            model=self.model,
            messages=messages,
            schema_model=SceneSpecification,
            schema_name="scene_specification",
            max_tokens=10000,
        )
        assert isinstance(result, SceneSpecification)
        return result

    def extract_events(self, request: EventExtractionRequest) -> ExtractedEvents:
        analysis_json = (
            request.analysis.model_dump_json(indent=2) if request.analysis else None
        )
        answers_text = "\n".join(
            f"- {answer.key}: {answer.answer} ({answer.answer_kind})"
            for answer in request.answers
        )
        prompt = events.build_prompt(
            request.transcript,
            request.witness_identifier,
            analysis_json,
            answers_text,
        )
        messages = [
            {"role": "system", "content": events.SYSTEM},
            {"role": "user", "content": prompt},
        ]
        result = self._complete_json(
            model=self.model,
            messages=messages,
            schema_model=ExtractedEvents,
            schema_name="extracted_events",
            max_tokens=7000,
        )
        assert isinstance(result, ExtractedEvents)
        return result

    def correlate_events(self, request: CorrelationRequest) -> CorrelationDecisions:
        prompt = correlation.build_prompt(
            json.dumps(request.source_event, ensure_ascii=False, indent=2),
            json.dumps(request.candidates, ensure_ascii=False, indent=2),
            request.witness_identifier,
        )
        messages = [
            {"role": "system", "content": correlation.SYSTEM},
            {"role": "user", "content": prompt},
        ]
        result = self._complete_json(
            model=self.model,
            messages=messages,
            schema_model=CorrelationDecisions,
            schema_name="correlation_decisions",
            max_tokens=5000,
        )
        assert isinstance(result, CorrelationDecisions)
        return result

    def detect_conflicts(self, request: ConflictDetectionRequest) -> ConflictFindings:
        prompt = conflicts.build_prompt(
            json.dumps(request.source_event, ensure_ascii=False, indent=2),
            json.dumps(request.candidate_event, ensure_ascii=False, indent=2),
            json.dumps(request.source_observation, ensure_ascii=False, indent=2),
            json.dumps(request.candidate_observation, ensure_ascii=False, indent=2),
        )
        messages = [
            {"role": "system", "content": conflicts.SYSTEM},
            {"role": "user", "content": prompt},
        ]
        result = self._complete_json(
            model=self.model,
            messages=messages,
            schema_model=ConflictFindings,
            schema_name="conflict_findings",
            max_tokens=3000,
        )
        assert isinstance(result, ConflictFindings)
        return result
