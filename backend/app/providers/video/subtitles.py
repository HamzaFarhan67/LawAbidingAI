"""Post-generation dialogue subtitles for generated witness videos."""

from __future__ import annotations

import logging
import re
import shutil
import subprocess
import tempfile
import textwrap
from pathlib import Path

logger = logging.getLogger(__name__)

_QUOTE_PATTERNS = (
    re.compile(r'["\u201c]([^"\u201d\n]{2,})["\u201d]'),
    re.compile(r"(?<![\w])['\u2018]([^'\u2019\n]{2,})['\u2019](?![\w])"),
)


def _key(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().strip(".,!?;:\u2026\"'").casefold()


def extract_dialogue(text: str) -> list[str]:
    found: list[tuple[int, str]] = []
    seen: set[str] = set()
    for pattern in _QUOTE_PATTERNS:
        for match in pattern.finditer(text):
            quote = match.group(1).strip()
            key = _key(quote)
            if quote and key not in seen:
                found.append((match.start(), quote))
                seen.add(key)
    found.sort(key=lambda item: item[0])
    return [quote for _, quote in found]


def _display(quote: str) -> str:
    return f"\u201c{quote}\u201d"


def _timestamp(seconds: float) -> str:
    total_ms = int(round(max(0.0, seconds) * 1000))
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    secs, millis = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def _merge_cues(cues: list[str], total: float, min_duration: float) -> list[str]:
    max_cues = max(1, int(total // min_duration))
    if len(cues) <= max_cues:
        return cues
    count = len(cues)
    merged: list[str] = []
    for index in range(max_cues):
        start = index * count // max_cues
        end = (index + 1) * count // max_cues
        merged.append(" ".join(cues[start:end]))
    return merged


def _timed_cues(cues: list[str], total: float) -> list[tuple[float, float, str]]:
    weights = [max(len(cue), 1) for cue in cues]
    total_weight = sum(weights)
    floor = min(1.8, total / len(cues))
    remaining = max(0.0, total - floor * len(cues))
    result: list[tuple[float, float, str]] = []
    cursor = 0.0
    for index, (cue, weight) in enumerate(zip(cues, weights, strict=True), start=1):
        span = floor + remaining * weight / total_weight
        start = cursor
        end = total if index == len(cues) else min(total, cursor + span)
        if end <= start:
            end = min(total, start + 0.5)
        result.append((start, end, cue))
        cursor = end
    return result


def _render_srt(cues: list[tuple[float, float, str]]) -> str:
    blocks: list[str] = []
    for index, (start, end, text) in enumerate(cues, start=1):
        wrapped = "\n".join(textwrap.wrap(text, width=44)) or text
        blocks.append(f"{index}\n{_timestamp(start)} --> {_timestamp(end)}\n{wrapped}\n")
    return "\n".join(blocks)


def _place_extra(
    cues: list[tuple[float, float, str]], quotes: list[str], total: float
) -> list[tuple[float, float, str]]:
    for quote in quotes:
        gaps: list[tuple[float, float]] = []
        cursor = 0.0
        for start, end, _ in sorted(cues):
            if start > cursor:
                gaps.append((cursor, start))
            cursor = max(cursor, end)
        if cursor < total:
            gaps.append((cursor, total))
        if not gaps:
            break
        start, end = max(gaps, key=lambda gap: gap[1] - gap[0])
        length = end - start
        if length < 1.0:
            continue
        cue_end = min(end, start + max(1.8, length * 0.5))
        cues.append((start, cue_end, _display(quote)))
    return cues


def build_srt(cues: list[str], duration_seconds: float) -> str:
    cleaned = [cue.strip() for cue in cues if cue and cue.strip()]
    if not cleaned:
        return ""
    total = max(1.0, float(duration_seconds))
    minimum = min(1.8, total)
    cleaned = _merge_cues(cleaned, total, minimum)
    return _render_srt(_timed_cues(cleaned, total))


def build_dialogue_srt(
    actions: list[str], transcript: str, duration_seconds: float
) -> str:
    total = max(1.0, float(duration_seconds))
    cleaned = [action.strip() for action in actions if action and action.strip()]
    windows = _timed_cues(cleaned, total) if cleaned else []
    cues: list[tuple[float, float, str]] = []
    used: set[str] = set()
    for start, end, action in windows:
        quotes = extract_dialogue(action)
        if not quotes:
            continue
        span = (end - start) / len(quotes)
        for index, quote in enumerate(quotes):
            cue_start = start + index * span
            cue_end = end if index == len(quotes) - 1 else start + (index + 1) * span
            cues.append((cue_start, cue_end, _display(quote)))
            used.add(_key(quote))
    remaining = [
        quote for quote in extract_dialogue(transcript) if _key(quote) not in used
    ]
    if cues:
        cues = _place_extra(cues, remaining, total)
    elif remaining:
        span = total / len(remaining)
        cues = [
            (
                index * span,
                total if index == len(remaining) - 1 else (index + 1) * span,
                _display(quote),
            )
            for index, quote in enumerate(remaining)
        ]
    return _render_srt(sorted(cues))


def burn_srt(video: bytes, srt: str, *, margin_v: int = 40) -> bytes | None:
    if not srt.strip():
        return None
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        logger.warning("FFmpeg is unavailable; skipping subtitle burn-in.")
        return None
    style = (
        "FontName=Arial,FontSize=20,PrimaryColour=&H00FFFFFF,"
        "OutlineColour=&H00000000,BorderStyle=3,Outline=2,Shadow=1,"
        f"Alignment=2,MarginV={margin_v}"
    )
    with tempfile.TemporaryDirectory(prefix="lawabiding-subtitles-") as temp:
        root = Path(temp)
        source = root / "input.mp4"
        captions = root / "captions.srt"
        output = root / "output.mp4"
        source.write_bytes(video)
        captions.write_text(srt, encoding="utf-8")
        command = [
            ffmpeg,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            "input.mp4",
            "-vf",
            "scale=trunc(iw/2)*2:trunc(ih/2)*2,"
            f"subtitles=captions.srt:force_style='{style}'",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-c:a",
            "copy",
            "output.mp4",
        ]
        result = subprocess.run(command, cwd=root, capture_output=True, text=True)
        if result.returncode != 0 or not output.is_file():
            logger.warning(
                "Subtitle burn-in failed: %s", (result.stderr or "").strip()[-600:]
            )
            return None
        return output.read_bytes()
