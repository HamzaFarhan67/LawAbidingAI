"""OpenRouter asynchronous video generation adapter."""

from __future__ import annotations

import base64
import logging
from typing import Any

import httpx

from app.core.config import Settings
from app.providers.openrouter_client import api_key, build_client, error_message
from app.providers.video.base import (
    VideoCapabilities,
    VideoJob,
    VideoProvider,
    VideoProviderError,
    VideoRequest,
)

logger = logging.getLogger(__name__)

_TERMINAL_FAILURES = {"failed", "cancelled", "expired"}


def _prompt(request: VideoRequest) -> str:
    actions = "; ".join(request.actions[:6]) or "No actions were described."
    return (
        "Create a short, neutral, observational-style illustrative visualisation of one "
        "witness's account. This is not actual footage, a reconstruction, or evidence of "
        "what happened. Use restrained documentary framing: a steady wide or medium shot, "
        "natural lighting, consistent location and geography. Avoid dramatic effects, "
        "stylised animation, and identifiable real people. "
        "Do not add text, captions, logos, watermarks, or on-screen titles. "
        "Use generic, neutral people and objects when details were not described. "
        "Do not invent faces, clothing, vehicle plates, exact times, or new actions. "
        f"Scene title: {request.title}. "
        f"Summary: {request.summary} "
        f"Setting: {request.setting}. "
        f"Described actions, in order: {actions}. "
        f"This clip is an illustrative visualisation for Witness {request.witness_identifier}."
    )


class OpenRouterVideoProvider(VideoProvider):
    name = "openrouter"

    def __init__(
        self, settings: Settings, *, client: httpx.Client | None = None
    ) -> None:
        self.settings = settings
        self.model = settings.video_model
        self.poll_interval_seconds = float(settings.openrouter_video_poll_seconds)
        self.max_wait_seconds = float(settings.openrouter_video_timeout_seconds)
        self._client = client or build_client(
            settings, api_key(settings, settings.video_api_key)
        )

    def capabilities(self) -> VideoCapabilities:
        return VideoCapabilities(
            text_to_video=True,
            image_conditioned=True,
            multiple_references=False,
            async_polling=True,
        )

    def _payload(self, request: VideoRequest, *, include_image: bool) -> dict[str, Any]:
        settings = self.settings
        raw_duration = request.parameters.get(
            "duration_seconds", settings.openrouter_video_duration
        )
        try:
            duration = int(raw_duration)
        except (TypeError, ValueError):
            duration = settings.openrouter_video_duration
        duration = max(1, min(30, duration))
        payload: dict[str, Any] = {
            "model": self.model,
            "prompt": _prompt(request),
            "duration": duration,
            "resolution": settings.openrouter_video_resolution,
            "aspect_ratio": settings.openrouter_video_aspect_ratio,
            "session_id": request.parameters.get("generation_id"),
        }
        # HeyGen Video does not advertise a generate_audio parameter. Omitting it avoids a
        # 400 from models that reject unsupported top-level fields. Models that support it
        # keep the explicit false value so they do not default to paid audio generation.
        if settings.openrouter_video_generate_audio:
            payload["generate_audio"] = True
        elif not self.model.startswith("heygen/"):
            payload["generate_audio"] = False
        if include_image and request.reference_images:
            reference = request.reference_images[0]
            encoded = base64.b64encode(reference.data).decode("ascii")
            payload["frame_images"] = [
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{reference.mime_type};base64,{encoded}"},
                    "frame_type": "first_frame",
                }
            ]
        return payload

    def submit(self, request: VideoRequest) -> str:
        if not self.model:
            raise VideoProviderError("No OpenRouter video model is configured.")
        if request.scenario_key and "fail" in request.scenario_key:
            raise VideoProviderError("The mock failure scenario was requested.")

        include_image = bool(request.reference_images)
        payload = self._payload(request, include_image=include_image)
        response = self._client.post("/videos", json=payload)
        if include_image and response.status_code == 400:
            logger.warning(
                "OpenRouter video model rejected the image reference; retrying text-only"
            )
            include_image = False
            response = self._client.post(
                "/videos", json=self._payload(request, include_image=False)
            )
        if response.status_code >= 400:
            raise VideoProviderError(
                f"OpenRouter video submission failed ({response.status_code}): "
                f"{error_message(response)}"
            )
        try:
            data = response.json()
        except ValueError as exc:
            raise VideoProviderError("OpenRouter returned an unreadable video job.") from exc
        job_id = str(data.get("id", "")).strip()
        if not job_id:
            raise VideoProviderError("OpenRouter did not return a video job id.")
        return job_id

    def poll(self, job_ref: str) -> VideoJob:
        response = self._client.get(f"/videos/{job_ref}")
        if response.status_code >= 400:
            return VideoJob(
                job_ref=job_ref,
                status="failed",
                error=(
                    f"OpenRouter video poll failed ({response.status_code}): "
                    f"{error_message(response)}"
                ),
            )
        data = response.json()
        status = str(data.get("status", "unknown"))
        if status == "completed":
            return VideoJob(job_ref=job_ref, status="succeeded", progress=100)
        if status in _TERMINAL_FAILURES:
            return VideoJob(
                job_ref=job_ref,
                status="failed",
                error=str(data.get("error") or f"Video job ended with status '{status}'."),
            )
        progress = data.get("progress")
        return VideoJob(
            job_ref=job_ref,
            status="running",
            progress=progress if isinstance(progress, int) else None,
        )

    def fetch(self, job_ref: str) -> bytes:
        response = self._client.get(f"/videos/{job_ref}/content?index=0")
        if response.status_code >= 400:
            raise VideoProviderError(
                f"OpenRouter video download failed ({response.status_code}): "
                f"{error_message(response)}"
            )
        if not response.content:
            raise VideoProviderError("OpenRouter returned an empty video file.")
        return response.content
