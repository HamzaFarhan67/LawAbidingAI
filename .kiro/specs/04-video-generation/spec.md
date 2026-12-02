# 04 — Individual Video Generation

## Context

Each witness account produces its own short illustrative video. Cost is the biggest external
risk, so the MVP ships a zero-cost provider that produces a real, clearly-labelled MP4.

## Requirements

- R1. `VideoProvider` interface: `capabilities()`, `submit(request) -> job_ref`,
  `poll(job_ref) -> status`, `fetch(job_ref) -> bytes`. Async-friendly but poll-based.
- R2. Default provider is **mock/ffmpeg**: composes supplied reference images (or generated
  storyboard cards) with slow pan/zoom, crossfades and a caption overlay into a clip of up
  to 30 s at 1280×720 H.264. Runs locally via FFmpeg.
- R3. Generation is manual, asynchronous (`202`), capped at 2 attempts, and deduplicated by
  `(testimony_id, scene_specification_id)` while active or succeeded.
- R4. Stored fields: provider, model, parameters, scene spec version, provider job id,
  attempts, status, error, output asset.
- R5. Completed MP4 is a `generated_video` asset linked to witness, testimony and scene spec
  version; original output is never overwritten.
- R6. Video page shows the label "Illustrative visualisation generated from Witness W00X's
  account." and access to testimony, transcript, clarifications, reference images, scene spec.
- R7. A real T2V/I2V provider can be added by config only after its docs are verified; the
  business layer must not change.
- R8. Provider failure is visible and retryable; it never blocks other testimony processing.

## User stories

- As an operator I can generate a short illustrative clip from a completed scene spec.
- As an operator I can retry a failed generation without duplicating a successful one.
- As a viewer I can watch the clip and jump to its source testimony and images.
- As a judge I can see plainly that the clip is illustrative, not footage.

## Acceptance criteria

- Requesting generation returns `202` with a job id; status moves
  `queued → running → succeeded`.
- The produced file is a playable MP4, has a caption frame containing "Illustrative
  visualisation", and is attached to the correct testimony.
- Clicking generate twice while running yields one job (`409` or same job id), one asset.
- A forced provider failure sets `failed` with a message; retry creates attempt 2; attempt 3
  is refused with a clear reason.
- Generating after editing event descriptions does not auto-regenerate the existing video.
- Regeneration creates a new asset; the previous asset remains retrievable.
- `GET /testimonies/{id}/generation-status` returns provider, model, status, attempts, asset id.
- Viewer cannot trigger generation.

## Technical design

- `providers/video/base.py`: dataclasses `VideoRequest`, `VideoJob`, `VideoCapabilities`.
  Capability flags: `text_to_video`, `image_conditioned`, `multiple_references`,
  `async_polling`.
- `providers/video/mock_ffmpeg.py`:
  - Builds a temp dir with normalised 1280×720 frames.
  - No images → 3 storyboard cards from scene spec (title, location, action; neutral palette).
  - 1–3 images → zoompan + xfade; more than 3 → first 3, noted in metadata.
  - Overlay: witness label + "Illustrative visualisation — not actual footage".
  - Output `libx264`, `yuv420p`, `+faststart`, ~24 fps.
  - Falls back to a still-image video if `drawtext` font is unavailable.
- `services/video_generation_service.py`: eligibility check (scene spec exists, not already
  active/succeeded), create `video_generations` row, enqueue job, link asset on success.
- Storage: write to temp, upload via `StorageProvider`, then commit asset row.
- Frontend: `components/media/VideoPlayer.tsx`, generation panel with status + retry,
  `app/(app)/cases/[caseId]/testimonies/[testimonyId]/video/page.tsx`.

## Tasks

1. Provider interface + capability model.
2. FFmpeg storyboard renderer (with/without images, font fallback).
3. `video_generations` model + service + worker.
4. Endpoints: generate, status, retry, list by testimony.
5. Playback UI with mandatory label and source links.
6. Tests: idempotency, retry cap, failure path, asset linkage, permissions.
7. Document how to add a real provider (env + adapter checklist).

## Out of scope

Multi-shot narrative editing, audio narration, lip-sync, 3D rendering, automatic
regeneration on timeline changes.

## Risks

- FFmpeg availability on the deployment host. Mitigation: detect at startup; if missing,
  fall back to a bundled static MP4 sample so the demo still works.
- Rendering time. Mitigation: cap to 3 images and 10 s; run in background.
- Users mistaking output for footage. Mitigation: burnt-in caption + persistent UI notice.
