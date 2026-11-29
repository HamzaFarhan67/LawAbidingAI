"""Small shared helpers for OpenRouter HTTP adapters."""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import Settings


def api_key(settings: Settings, specific_key: str = "") -> str:
    return (settings.openrouter_api_key or specific_key).strip()


def base_url(settings: Settings) -> str:
    return (settings.openrouter_base_url or settings.llm_base_url).rstrip("/")


def build_client(settings: Settings, key: str) -> httpx.Client:
    headers = {
        "Authorization": f"Bearer {key}",
        "Accept": "application/json",
    }
    if settings.openrouter_app_title:
        headers["X-Title"] = settings.openrouter_app_title
    if settings.openrouter_http_referer:
        headers["HTTP-Referer"] = settings.openrouter_http_referer
    return httpx.Client(
        base_url=base_url(settings),
        headers=headers,
        timeout=httpx.Timeout(settings.openrouter_timeout_seconds),
    )


def error_message(response: httpx.Response) -> str:
    """Extract a readable, bounded OpenRouter error message."""
    try:
        payload: Any = response.json()
    except ValueError:
        payload = None
    if isinstance(payload, dict):
        error = payload.get("error")
        if isinstance(error, dict):
            message = error.get("message")
            if message:
                return str(message)[:800]
        message = payload.get("message")
        if message:
            return str(message)[:800]
    text = (response.text or "").strip()
    return (text or f"HTTP {response.status_code}")[:800]
