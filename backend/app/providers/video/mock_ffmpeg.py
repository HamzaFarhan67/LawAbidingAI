"""Zero-cost, offline video provider.

Renders a short MP4 with Pillow-composed frames and FFmpeg encoding. No images produces
three neutral storyboard cards from the scene specification; one to three reference images
are used as `image_conditioned` input. The caption is burned into every frame and the
output is clearly labelled as illustrative.
"""

from __future__ import annotations

import io
import shutil
import subprocess
import tempfile
import uuid
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

from app.providers.video.base import (
    ILLUSTRATIVE_CAPTION,
    VideoCapabilities,
    VideoJob,
    VideoProvider,
    VideoProviderError,
    VideoRequest,
)

FPS = 24
DEFAULT_SECONDS = 7.0
MIN_SECONDS = 1.0
MAX_SECONDS = 30.0
TRANSITION_SECONDS = 0.5
WIDTH = 1280
HEIGHT = 720
MAX_IMAGES = 3
CAPTION_TEXT = ILLUSTRATIVE_CAPTION

FALLBACK_VIDEO = Path(__file__).resolve().parent / "fallback" / "sample.mp4"

_FONT_BOLD_CANDIDATES = (
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/calibrib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
)
_FONT_CANDIDATES = (
    "C:/Windows/Fonts/segoeui.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/calibri.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
)

_INK = (15, 23, 42)
_MUTED = (71, 85, 105)
_STONE = (244, 244, 242)
_ACCENT = (29, 78, 216)
_WHITE = (255, 255, 255)


@lru_cache
def _font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in _FONT_BOLD_CANDIDATES if bold else _FONT_CANDIDATES:
        if Path(candidate).is_file():
            try:
                return ImageFont.truetype(candidate, size)
            except OSError:
                continue
    return ImageFont.load_default()


def _wrap(draw: ImageDraw.ImageDraw, text: str, font, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if draw.textlength(candidate, font=font) <= max_width or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def _draw_wrapped(
    draw: ImageDraw.ImageDraw,
    text: str,
    font,
    fill,
    x: int,
    y: int,
    max_width: int,
    *,
    line_height: int,
    max_lines: int | None = None,
) -> int:
    lines = _wrap(draw, text, font, max_width)
    if max_lines is not None and len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = f"{lines[-1].rstrip()}…"
    for line in lines:
        draw.text((x, y), line, font=font, fill=fill)
        y += line_height
    return y


def _caption_layer(witness_identifier: str) -> Image.Image:
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    bar_height = 96
    draw.rectangle(
        (0, HEIGHT - bar_height, WIDTH, HEIGHT),
        fill=(15, 23, 42, 215),
    )
    draw.rectangle((0, HEIGHT - bar_height, 8, HEIGHT), fill=(37, 99, 235, 255))
    title_font = _font(27, bold=True)
    sub_font = _font(19)
    title = CAPTION_TEXT
    subtitle = f"Generated from Witness {witness_identifier}'s account."
    title_width = draw.textlength(title, font=title_font)
    sub_width = draw.textlength(subtitle, font=sub_font)
    draw.text(
        ((WIDTH - title_width) / 2, HEIGHT - bar_height + 20),
        title,
        font=title_font,
        fill=_WHITE,
    )
    draw.text(
        ((WIDTH - sub_width) / 2, HEIGHT - bar_height + 58),
        subtitle,
        font=sub_font,
        fill=(203, 213, 225),
    )
    return layer


def _storyboard_cards(request: VideoRequest) -> list[Image.Image]:
    cards: list[Image.Image] = []

    # Card 1: account title.
    card = Image.new("RGBA", (WIDTH, HEIGHT), (*_STONE, 255))
    draw = ImageDraw.Draw(card)
    draw.rectangle((0, 0, 18, HEIGHT), fill=(*_ACCENT, 255))
    draw.text((80, 90), "ILLUSTRATIVE ACCOUNT", font=_font(20, bold=True), fill=_MUTED)
    draw.text(
        (80, 130),
        f"Witness {request.witness_identifier}",
        font=_font(56, bold=True),
        fill=_INK,
    )
    _draw_wrapped(
        draw,
        request.title,
        _font(36),
        _INK,
        80,
        230,
        WIDTH - 160,
        line_height=48,
        max_lines=2,
    )
    _draw_wrapped(
        draw,
        request.summary,
        _font(24),
        _MUTED,
        80,
        380,
        WIDTH - 180,
        line_height=36,
        max_lines=4,
    )
    cards.append(card)

    # Card 2: setting.
    card = Image.new("RGBA", (WIDTH, HEIGHT), (250, 250, 249, 255))
    draw = ImageDraw.Draw(card)
    draw.text((80, 90), "SETTING", font=_font(22, bold=True), fill=_ACCENT)
    _draw_wrapped(
        draw,
        request.setting or "No setting was described.",
        _font(40),
        _INK,
        80,
        150,
        WIDTH - 160,
        line_height=56,
        max_lines=4,
    )
    draw.line((80, 470, WIDTH - 80, 470), fill=(214, 211, 209), width=2)
    draw.text(
        (80, 500),
        "Environment and positions are based only on the described account.",
        font=_font(20),
        fill=_MUTED,
    )
    cards.append(card)

    # Card 3: described actions.
    card = Image.new("RGBA", (WIDTH, HEIGHT), (245, 245, 244, 255))
    draw = ImageDraw.Draw(card)
    draw.text((80, 90), "DESCRIBED ACTIONS", font=_font(22, bold=True), fill=_ACCENT)
    actions = request.actions[:4] or ["No actions were described."]
    y = 160
    for index, action in enumerate(actions, start=1):
        draw.ellipse((80, y + 8, 104, y + 32), fill=(*_ACCENT, 255))
        draw.text((88, y + 12), str(index), font=_font(15, bold=True), fill=_WHITE)
        y = _draw_wrapped(
            draw,
            action,
            _font(28),
            _INK,
            124,
            y,
            WIDTH - 220,
            line_height=40,
            max_lines=2,
        )
        y += 18
    cards.append(card)
    return cards


def _reference_cards(request: VideoRequest) -> list[Image.Image]:
    cards: list[Image.Image] = []
    for reference in request.reference_images[:MAX_IMAGES]:
        try:
            image = Image.open(io.BytesIO(reference.data))
        except Exception as exc:  # noqa: BLE001 - bad image should fail the generation cleanly
            raise VideoProviderError(
                f"Could not read reference image: {reference.filename}"
            ) from exc
        image = ImageOps.exif_transpose(image).convert("RGB")
        card = ImageOps.fit(image, (WIDTH, HEIGHT), method=Image.LANCZOS).convert("RGBA")
        draw = ImageDraw.Draw(card)
        label = f"{reference.usage_role.replace('_', ' ')} · {reference.filename}"
        label_font = _font(18)
        label_width = draw.textlength(label, font=label_font)
        draw.rectangle((24, 24, 24 + label_width + 24, 64), fill=(15, 23, 42, 180))
        draw.text((36, 32), label, font=label_font, fill=_WHITE)
        cards.append(card)
    return cards


def _zoom_view(card: Image.Image, progress: float) -> Image.Image:
    width, height = card.size
    zoom = 1.0 + 0.06 * progress
    crop_width = int(width / zoom)
    crop_height = int(height / zoom)
    left = (width - crop_width) // 2
    top = (height - crop_height) // 2
    return card.crop((left, top, left + crop_width, top + crop_height)).resize(
        (width, height), Image.LANCZOS
    )


def _render_frames(
    cards: list[Image.Image],
    caption: Image.Image,
    frame_dir: Path,
    target_seconds: float,
) -> None:
    count = len(cards)
    transition_frames = int(TRANSITION_SECONDS * FPS)
    hold_frames = int(
        max(1.5, (target_seconds - (count - 1) * TRANSITION_SECONDS) / count) * FPS
    )

    def save(frame: Image.Image, index: int) -> None:
        composed = frame.convert("RGBA")
        composed.alpha_composite(caption)
        composed.convert("RGB").save(
            frame_dir / f"frame_{index:05d}.jpg", "JPEG", quality=86
        )

    index = 1
    for card_index, card in enumerate(cards):
        for step in range(hold_frames):
            progress = step / max(1, hold_frames - 1)
            save(_zoom_view(card, progress), index)
            index += 1
        if card_index < count - 1:
            for step in range(transition_frames):
                alpha = (step + 1) / (transition_frames + 1)
                blended = Image.blend(
                    _zoom_view(card, 1.0),
                    _zoom_view(cards[card_index + 1], 0.0),
                    alpha,
                )
                save(blended, index)
                index += 1


def _encode(frame_dir: Path, output: Path) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise VideoProviderError("FFmpeg is not installed or is not on PATH.")
    command = [
        ffmpeg,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-framerate",
        str(FPS),
        "-start_number",
        "1",
        "-i",
        str(frame_dir / "frame_%05d.jpg"),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-an",
        str(output),
    ]
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 0:
        detail = (result.stderr or "unknown FFmpeg error").strip()[-600:]
        raise VideoProviderError(f"FFmpeg could not encode the video: {detail}")


class MockFFmpegVideoProvider(VideoProvider):
    name = "mock_ffmpeg"
    model = "storyboard-v1"
    poll_interval_seconds = 0.5
    max_wait_seconds = 60.0

    def __init__(self) -> None:
        self._outputs: dict[str, Path] = {}
        self._temps: dict[str, Path] = {}

    def capabilities(self) -> VideoCapabilities:
        return VideoCapabilities(
            text_to_video=True,
            image_conditioned=True,
            multiple_references=True,
            async_polling=True,
        )

    def submit(self, request: VideoRequest) -> str:
        if request.scenario_key and "fail" in request.scenario_key:
            raise VideoProviderError("The mock video provider was asked to fail.")

        job_ref = uuid.uuid4().hex
        temp_dir = Path(tempfile.mkdtemp(prefix="lawabiding-video-"))
        output = temp_dir / "output.mp4"

        if shutil.which("ffmpeg") is None and FALLBACK_VIDEO.is_file():
            output.write_bytes(FALLBACK_VIDEO.read_bytes())
            self._outputs[job_ref] = output
            self._temps[job_ref] = temp_dir
            return job_ref

        try:
            try:
                requested = float(
                    request.parameters.get("duration_seconds", DEFAULT_SECONDS)
                )
            except (TypeError, ValueError):
                requested = DEFAULT_SECONDS
            target_seconds = max(MIN_SECONDS, min(MAX_SECONDS, requested))

            if request.reference_images:
                cards = _reference_cards(request)
            else:
                cards = _storyboard_cards(request)
            if not cards:
                raise VideoProviderError("No frames could be prepared for the video.")
            frame_dir = temp_dir / "frames"
            frame_dir.mkdir()
            _render_frames(
                cards,
                _caption_layer(request.witness_identifier),
                frame_dir,
                target_seconds,
            )
            _encode(frame_dir, output)
        except VideoProviderError:
            shutil.rmtree(temp_dir, ignore_errors=True)
            raise
        except Exception as exc:  # noqa: BLE001 - provider failures are user-visible
            shutil.rmtree(temp_dir, ignore_errors=True)
            raise VideoProviderError(f"Could not render the video: {exc}") from exc

        self._outputs[job_ref] = output
        self._temps[job_ref] = temp_dir
        return job_ref

    def poll(self, job_ref: str) -> VideoJob:
        if job_ref not in self._outputs:
            return VideoJob(job_ref=job_ref, status="failed", error="Unknown job reference.")
        return VideoJob(job_ref=job_ref, status="succeeded", progress=100)

    def fetch(self, job_ref: str) -> bytes:
        output = self._outputs.get(job_ref)
        if output is None or not output.is_file():
            raise VideoProviderError("The generated video file is missing.")
        try:
            return output.read_bytes()
        finally:
            temp_dir = self._temps.pop(job_ref, None)
            self._outputs.pop(job_ref, None)
            if temp_dir is not None:
                shutil.rmtree(temp_dir, ignore_errors=True)
