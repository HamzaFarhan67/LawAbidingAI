"""OpenRouter speech-to-text adapter."""

from __future__ import annotations

import base64
import logging
from pathlib import Path

import httpx

from app.core.config import Settings
from app.providers.openrouter_client import api_key, build_client, error_message
from app.providers.speech.base import (
    SpeechProvider,
    SpeechProviderError,
    SpeechRequest,
    SpeechResult,
)

logger = logging.getLogger(__name__)

_MIME_FORMATS = {
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/m4a": "m4a",
    "audio/ogg": "ogg",
    "audio/flac": "flac",
    "audio/aac": "aac",
}
_SUFFIX_FORMATS = {
    ".wav": "wav",
    ".mp3": "mp3",
    ".webm": "webm",
    ".m4a": "m4a",
    ".ogg": "ogg",
    ".flac": "flac",
    ".aac": "aac",
}


def audio_format(mime_type: str, filename: str) -> str:
    if mime_type in _MIME_FORMATS:
        return _MIME_FORMATS[mime_type]
    suffix = Path(filename).suffix.lower()
    if suffix in _SUFFIX_FORMATS:
        return _SUFFIX_FORMATS[suffix]
    raise SpeechProviderError(
        "The audio format is not supported by OpenRouter transcription. "
        "Use WAV, MP3, WebM, M4A, OGG, FLAC or AAC."
    )


class OpenRouterSpeechProvider(SpeechProvider):
    name = "openrouter"

    def __init__(
        self, settings: Settings, *, client: httpx.Client | None = None
    ) -> None:
        self.settings = settings
        self.model = settings.speech_model
        self._client = client or build_client(
            settings, api_key(settings, settings.speech_api_key)
        )

    def transcribe(self, request: SpeechRequest) -> SpeechResult:
        if not self.model:
            raise SpeechProviderError("No OpenRouter speech model is configured.")
        fmt = audio_format(request.mime_type, request.filename)
        payload: dict[str, object] = {
            "model": self.model,
            "input_audio": {
                "data": base64.b64encode(request.audio).decode("ascii"),
                "format": fmt,
            },
        }
        if request.language:
            payload["language"] = request.language

        response = self._client.post("/audio/transcriptions", json=payload)
        if response.status_code >= 400:
            message = (
                f"OpenRouter transcription failed ({response.status_code}): "
                f"{error_message(response)}"
            )
            if (
                response.status_code in (402, 403)
                and self.settings.speech_fallback_model
                and fmt in {"wav", "mp3"}
            ):
                return self._chat_transcription(request, fmt, message)
            raise SpeechProviderError(message)

        try:
            data = response.json()
        except ValueError as exc:
            raise SpeechProviderError("OpenRouter returned an unreadable transcript.") from exc
        text = str(data.get("text", "")).strip()
        if not text:
            raise SpeechProviderError("The transcription provider returned an empty transcript.")
        usage = data.get("usage") or {}
        logger.info(
            "OpenRouter transcription used model %s (cost %s)",
            self.model,
            usage.get("cost"),
        )
        return SpeechResult(
            text=text,
            provider=self.name,
            model=self.model,
            language=data.get("language") or request.language,
            duration_seconds=usage.get("seconds"),
        )

    def _chat_transcription(
        self, request: SpeechRequest, fmt: str, original_error: str
    ) -> SpeechResult:
        """Fallback for accounts without paid audio credits.

        The Responses API accepts audio input on supported chat models. This is not a
        dedicated STT endpoint, so it is opt-in through SPEECH_FALLBACK_MODEL.
        """
        model = self.settings.speech_fallback_model
        logger.warning(
            "Dedicated OpenRouter transcription was rejected; using chat fallback model %s",
            model,
        )
        payload = {
            "model": model,
            "input": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "input_text",
                            "text": (
                                "Transcribe the speech in this audio exactly. "
                                "Return only the transcript text, with no commentary, "
                                "speaker labels, or formatting."
                            ),
                        },
                        {
                            "type": "input_audio",
                            "input_audio": {
                                "data": base64.b64encode(request.audio).decode("ascii"),
                                "format": fmt,
                            },
                        },
                    ],
                }
            ],
            "temperature": 0,
        }
        response = self._client.post("/responses", json=payload)
        if response.status_code >= 400:
            raise SpeechProviderError(
                f"{original_error} Chat fallback also failed ({response.status_code}): "
                f"{error_message(response)}"
            )
        try:
            data = response.json()
        except ValueError as exc:
            raise SpeechProviderError("The chat fallback returned an unreadable response.") from exc

        text = _responses_text(data)
        if not text:
            raise SpeechProviderError("The chat fallback returned an empty transcript.")
        return SpeechResult(
            text=text,
            provider=f"{self.name}_chat",
            model=model,
            language=request.language,
            duration_seconds=None,
        )


def _responses_text(payload: dict) -> str:
    output = payload.get("output") or []
    parts: list[str] = []
    for item in output:
        if not isinstance(item, dict):
            continue
        for content in item.get("content") or []:
            if isinstance(content, dict) and content.get("type") in {
                "output_text",
                "text",
            }:
                text = content.get("text")
                if text:
                    parts.append(str(text))
    return "\n".join(parts).strip()

