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


def _join(items: list[str], fallback: str) -> str:
    return "; ".join(item.strip() for item in items if item and item.strip()) or fallback


def _prompt(request: VideoRequest) -> str:
    actions = _join(request.actions, "No actions were described.")
    entities = _join(request.entities, "No people or objects were described.")
    spatial = _join(request.spatial, "No spatial relationships were described.")
    temporal = _join(request.temporal, "No temporal references were described.")
    uncertainties = _join(request.uncertainties, "No specific uncertainties were listed.")
    dialogue = _join(request.dialogue, "No spoken dialogue was described.")
    notes = _join(request.notes, "None.")
    try:
        duration = int(request.parameters.get("duration_seconds", 20))
    except (TypeError, ValueError):
        duration = 20
    duration = max(1, min(30, duration))
    reference = (
        "A first-frame reference image is supplied for environment and geography only. "
        "Do not treat it as footage of the event, as proof, or as a source for people's "
        "appearance."
        if request.reference_images
        else "No reference image is supplied."
    )
    return (
        "Create a continuous, neutral, observational-style illustrative visualisation of one "
        "witness's account, approximately "
        f"{duration} seconds long. This is not actual footage, a reconstruction, or evidence "
        "of what happened. Build a coherent mini-scene, not a slideshow, storyboard, montage "
        "of still cards, or sequence of captions. Do not use static cards or freeze frames. "
        "Establishing context: open with a short establishing view from the witness's position "
        "that shows the setting, room layout, important objects and the relative positions of "
        "the people, so a viewer can understand where the event happens. Then follow the "
        "described actions in chronological order, giving each action enough screen time to be "
        "understood. End on the last thing the witness saw, with a brief hold on the immediate "
        "aftermath. Use smooth, motivated camera movement and at most two or three simple cuts; "
        "do not rush the sequence. "
        "Camera: first-person point of view from the witness's eyes, at the witness's eye "
        "height and position, looking where the witness looked. Do not show the witness; "
        "the witness's hands or forearms may appear only when the account describes their "
        "own actions. Do not use a third-person, omniscient, or cinematic observer camera. "
        "Keep the camera at the witness's physical position for the entire clip. Do not move "
        "the camera through walls, doors, windows, vehicles or shelving. If the witness looked "
        "through glass, keep the glass between the camera and the interior and do not place "
        "the camera inside. "
        "Use restrained documentary framing, natural lighting, and consistent location and "
        "geography. Avoid dramatic effects, stylised animation, slow motion, camera "
        "tricks, and identifiable real people. "
        "Keep the same people, clothing, objects and room layout throughout the clip; nothing "
        "may change or disappear between shots. Use generic, neutral people and objects when "
        "details were not described. "
        "Do not invent faces, clothing, vehicle plates, exact clock times, or new actions. "
        "Do not render text, subtitles, captions, logos, watermarks, timestamps, or "
        "on-screen titles; captions are added in post-production. Keep the lower third of "
        "the frame relatively uncluttered. The clip is silent. "
        "Treat the details below as factual constraints, not as a shot list. Visualise "
        "only what the witness described as seen; do not depict context-only places, "
        "unknown details, or demeanour as visible facts. "
        f"{reference} "
        f"Scene title: {request.title}. "
        f"Summary: {request.summary} "
        f"Setting: {request.setting}. "
        f"People and objects: {entities}. "
        f"Spatial layout: {spatial}. "
        f"Timing and sequence: {temporal}. "
        f"Described actions, in order: {actions}. "
        f"Spoken dialogue: {dialogue} Do not invent dialogue, and keep off-screen "
        "voices off-screen. "
        f"Must remain uncertain or unseen: {uncertainties}. "
        f"Notes: {notes} "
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
