# Backend Guide

The backend is a single FastAPI application. Routes translate HTTP; services own business
rules; models own persistence; providers own external integrations.

Run everything from `backend/` unless stated otherwise.

```powershell
uv sync
uv run uvicorn app.main:app --reload --port 8000
uv run pytest
uv run ruff check app tests
```

## Directory map

```text
backend/
  app/
    main.py                  FastAPI factory, CORS, router registration, lifespan
    api/routes/              one module per resource
      auth.py                login and current user
      cases.py               case create/list/read
      witnesses.py           witness create/list/read
      testimonies.py         testimony create/list/read, transcript corrections
      media.py               upload, metadata, authenticated content
      processing.py          transcribe, analyse, read analysis
      clarification.py       clarification state and answers
      scene.py               scene specification list/latest/build
      video.py               generate, status, generation history
      events.py              extract events, list testimony events
      correlation.py         trigger correlation
      timeline.py            combined/witness/compare timeline read model
      comparisons.py         witness comparison read model
      health.py              health check
    core/
      config.py              Pydantic settings from .env
      enums.py               all domain enums
      errors.py              AppError + structured exception handlers
      ids.py                 UUID helper
      permissions.py         auth dependencies, case/witness/testimony/media access
      security.py            bcrypt + JWT
      time.py                UTC helpers
    db/
      base.py                declarative base + constraint naming
      session.py             engine/session dependency, SQLite folder bootstrap
      seed.py                idempotent demo seed; applies migrations
    models/                  SQLAlchemy tables (see DATA_MODEL.md)
    schemas/                 Pydantic request/response/AI contracts
    services/                business logic
    providers/
      llm/                   LLM interface, mock, OpenRouter, prompts
      speech/                speech-to-text interface, mock, OpenRouter
      video/                 video interface, mock FFmpeg, OpenRouter
      storage/               local storage interface and implementation
      mock/scenarios.py      fixture scenario resolution
      openrouter_client.py   shared OpenRouter HTTP client
    workers/
      jobs.py                background job dispatcher and failure handling
  alembic/                   migrations and environment
  tests/                     pytest suite
  pyproject.toml             uv dependencies and tool config
  uv.lock                    committed lockfile
  .python-version            3.11
```

## Layering rules

1. A route declares the HTTP contract and dependencies.
2. A service performs the work and owns the transaction.
3. A model is a persistence structure, not a place for business rules.
4. A provider is replaceable; no vendor SDK leaks into services.
5. Every AI result is validated by a Pydantic model before it is stored.

Never call `db.commit()` in a route. Never import a provider SDK outside `app/providers/`.

## Application bootstrap

`app/main.py`:

- creates the FastAPI app,
- configures CORS from `CORS_ORIGINS`,
- registers structured exception handlers,
- mounts every router under `API_PREFIX` (`/api`),
- ensures the media directory exists on startup.

Health: `GET /api/health` returns service, version, environment and database status.

## Configuration

`app/core/config.py` uses `pydantic-settings` and reads `.env` then `../.env`.

Key settings:

| Setting | Meaning |
|---|---|
| `DATABASE_URL` | SQLite or PostgreSQL URL |
| `SECRET_KEY` | JWT signing key; default is dev-only |
| `CORS_ORIGINS` | Comma-separated frontend origins |
| `PROVIDER_MODE` | `mock` forces all provider mocks |
| `LLM_PROVIDER`, `LLM_MODEL` | Text extraction/analysis/scene/events |
| `VISION_MODEL` | Model used for image analysis inside the LLM adapter |
| `SPEECH_PROVIDER`, `SPEECH_MODEL` | Transcription |
| `VIDEO_PROVIDER`, `VIDEO_MODEL` | Video generation |
| `OPENROUTER_*` | Shared key, base URL, timeouts, video parameters |
| `STORAGE_PROVIDER`, `MEDIA_ROOT` | Local storage |
| `MAX_UPLOAD_MB`, `MAX_IMAGES_PER_TESTIMONY` | Upload limits |
| `MAX_CLARIFICATION_QUESTIONS`, `MAX_VIDEO_ATTEMPTS` | Workflow limits |

`VISION_PROVIDER` exists in settings/env but is not read by the provider factory. Image
analysis runs through the LLM provider using `VISION_MODEL`.

## Authentication and permissions

`app/core/security.py`:

- bcrypt hashing/verification (72-byte limit),
- HS256 access token with `sub`, `role`, `exp`.

`app/core/permissions.py`:

- `get_current_user` — bearer token to user.
- `require_operator` — global operator only (case creation).
- `get_case_access` — case + membership; non-members get `404`.
- `require_case_operator` — operator membership required.
- `get_witness_access`, `get_testimony_access`, `get_media_access` — resolve the parent case and
  enforce membership.
- `ensure_case_operator` — service-level guard used by mutation routes.

Viewers can read case-scoped data. They cannot create witnesses, testimonies, corrections,
uploads, processing jobs, scene specifications or videos.

## Error contract

`app/core/errors.py` returns:

```json
{ "detail": { "code": "operator_required", "message": "...", "field": "optional" } }
```

Validation errors add an `errors` array. Unhandled exceptions return `internal_error` without a
stack trace. `401` responses include `WWW-Authenticate: Bearer`.

Common codes: `not_authenticated`, `invalid_credentials`, `operator_required`,
`case_not_found`, `transcript_required`, `analysis_required`, `clarification_incomplete`,
`scene_specification_required`, `max_attempts_reached`, `invalid_status_transition`,
`file_too_large`, `invalid_audio_file`, `invalid_image_file`.

## Services

| Service | Responsibility |
|---|---|
| `case_service.py` | Create case + operator membership; list member cases; case counts |
| `witness_service.py` | Generate `W001` identifiers; create/list witnesses |
| `testimony_service.py` | Create testimony, immutable transcript + versions, corrections, read models |
| `media_service.py` | Magic-byte validation, image roles, limits, SHA-256 dedupe, storage write |
| `transcription_service.py` | Read audio, call speech provider, create original transcript version |
| `testimony_analysis_service.py` | Analyse transcript + images, store validated analysis, plan questions |
| `clarification_service.py` | Forbidden-question filter, question cap, unknown answers, one-at-a-time state |
| `scene_generation_service.py` | Build versioned scene specification from analysis + answers + images |
| `video_generation_service.py` | Eligibility, attempt caps, provider submit/poll/fetch, asset linkage |
| `event_extraction_service.py` | Create pending timeline update and proposed event/observation rows |
| `correlation_features.py` | Six-signal feature builder and deterministic guardrails |
| `correlation_service.py` | Candidate set, matching, conflicts, corroboration, invalidation |
| `comparison_service.py` | Witness comparison aligned by event |
| `timeline_service.py` | Build the combined/witness/compare timeline read model |
| `job_service.py` | Queue, dedupe, retry, start/succeed/fail DB jobs |
| `testimony_state.py` | Allowed processing-status transitions |
| `audit_service.py` | Append audit rows; caller commits |

### Testimony creation

`POST /api/witnesses/{id}/testimonies`:

- creates a testimony,
- if a transcript is supplied, creates `TranscriptVersion(v1, is_original=True)` and sets status
  `transcribed`,
- otherwise leaves it `draft` until audio is uploaded,
- accepts an optional `scenario_key` for deterministic mock fixtures.

`testimony.transcript` is the original and is never overwritten. `effective_transcript()` returns
the latest transcript version, falling back to the column.

### Transcription

`run_transcription`:

1. requires `original_audio_asset_id`,
2. reads bytes through storage,
3. calls `SpeechProvider.transcribe`,
4. creates the original transcript version if absent,
5. sets `transcript_status=available`, `processing_status=transcribed`,
6. writes audit.

### Analysis

`run_analysis`:

1. requires an effective transcript,
2. calls `LLMProvider.analyse_testimony`,
3. calls `analyse_image` for every reference image,
4. **deletes the previous analysis for this testimony** and stores the new one,
5. asks `LLMProvider.plan_clarification`,
6. filters forbidden questions and caps the list,
7. sets `awaiting_clarification` or `ready_for_generation`.

Input hash = transcript + sorted image SHA-256 values.

### Clarification

`respond`:

- accepts an explicit `question_id` or picks the first pending question,
- rejects answering an answered question,
- classifies unknown answers,
- appends an answer row,
- marks the question answered,
- sets `ready_for_generation` when none remain.

### Scene specification

`build_scene_specification`:

- requires analysis and no pending questions,
- calls `LLMProvider.build_scene_specification`,
- appends clarification answers as attributes with source/certainty,
- computes an input hash; unchanged input returns the existing version,
- stores a new version otherwise.

### Video generation

`request_generation`:

- operator only,
- requires a scene specification,
- returns an active generation if one exists,
- enforces one success per scene version,
- reuses a failed attempt until `max_attempts`,
- creates a `VideoGeneration` and a `generate_video` job.

`run_generation`:

- marks running,
- reads up to 3 reference images,
- respects provider capabilities (`image_conditioned`, `multiple_references`),
- submits and polls,
- stores the MP4 as a `generated_video` media asset,
- links it to the generation and sets the testimony `completed`,
- records provider, model, parameters, reference counts and output hash.

The mock provider renders a real MP4 with FFmpeg. If FFmpeg is unavailable it falls back to a
bundled sample MP4.

### Event extraction

`run_event_extraction`:

- requires an effective transcript,
- uses the latest analysis if present,
- computes an input hash; unchanged input returns the existing pending/approved update,
- supersedes and deletes previous pending proposed rows,
- creates a `TimelineUpdate(status=pending)`,
- creates `Event` + `Observation` rows with `approval_status=proposed`,
- adds `before` relationships between consecutive events,
- writes a summary and audit entry.

It does **not** approve anything and does **not** correlate across witnesses.

### Timeline read model

`build_timeline`:

- resolves visible statuses (`approved`, plus `proposed` for operators when requested),
- loads witnesses, events, observations, media, conflicts and relationships,
- groups observations by event,
- attaches media by each observation's testimony,
- derives `time_label` from `temporal_data`,
- sorts established before uncertain, then by `chronology_index`,
- returns lanes and groups.

## Phase 5 correlation

`correlation_service.py`:

- `request_correlation` validates operator access, a pending owning update, extracted events,
  retries and active jobs, then enqueues `correlate_events`.
- `run_correlation` clears previous correlation rows for the owning update, loads the candidate
  set (approved + other pending proposed events), computes six signals, asks the provider,
  applies guardrails, writes relationships, detects conflicts, writes corroboration inferences,
  updates the summary and audits the run.
- Strong matches use `related_to` + `match_class=strong_match`; read models collapse them.
- Possible/ambiguous matches use `possibly_same_event` and keep distinct events.
- `invalidate_dependents` deletes rows whose `upstream_update_ids` reference a superseded
  update and marks the owning update `requires_correlation`.
- `recompute_dependents` enqueues and runs correlation again after an extraction supersede.

`correlation_features.py` provides actor/object/action/location/timing/context signals,
opposite-action detection and the guardrails.

`comparison_service.py` builds the aligned comparison response, including `not_observed` cells,
conflicts, possible matches and corroboration.



### LLM

`app/providers/llm/base.py` defines:

- `analyse_testimony`
- `analyse_image`
- `plan_clarification`
- `build_scene_specification`
- `extract_events`
- `correlate_events`
- `detect_conflicts`

`MockLLMProvider` loads JSON from `app/providers/mock/fixtures/<scenario>/`. Fixtures include
analysis, image analysis, clarification, scene and events for shop, gallery and wedding
scenarios.

`OpenRouterLLMProvider` uses the shared client and the prompt modules in
`app/providers/llm/prompts/`. It validates responses into the same Pydantic contracts. The
text model comes from `LLM_MODEL`; image analysis uses `VISION_MODEL` (falling back to the text
model).

### Speech

`SpeechProvider.transcribe` takes audio bytes, MIME type, filename, scenario key and witness
identifier. Mock returns the scenario transcript. OpenRouter uses `SPEECH_MODEL`, with optional
`SPEECH_FALLBACK_MODEL`.

### Video

`VideoProvider` has `capabilities()`, `submit()`, `poll()` and `fetch()`.
`MockFFmpegVideoProvider` builds a 1280×720 H.264 clip from storyboard cards or up to three
reference images. `OpenRouterVideoProvider` submits and polls a remote job.

### Storage

`StorageProvider` has `save`, `read`, `delete`. Only local disk is implemented. Keys are
`cases/{case_id}/{asset_type}/{uuid}{ext}`. Path traversal is rejected.

## Background jobs

`app/workers/jobs.py`:

- loads a queued job,
- marks it running,
- dispatches by `job_type`,
- on failure rolls back, records the error, updates the testimony status and (for video) the
  generation row,
- marks success when the service returns.

Job types currently dispatched: transcribe, analyse, generate_video, extract_events,
correlate_events. `propose_update` is a stub and returns `501`.

## Models

See [`DATA_MODEL.md`](DATA_MODEL.md) for the full dictionary. The files are:

`user.py`, `case.py`, `witness.py`, `testimony.py`, `media_asset.py`, `job.py`, `analysis.py`,
`clarification.py`, `scene.py`, `video.py`, `timeline.py`, `event.py`, `inference.py`, `audit.py`.

`models/__init__.py` imports every model so Alembic sees the full metadata.

## Schemas

- `auth.py`, `case.py`, `witness.py`, `testimony.py`, `media.py` — API I/O.
- `processing.py` — jobs, analysis, clarification, scene reads.
- `video.py`, `timeline.py`, `events.py` — Phase 3/4 contracts.
- `ai.py` — validated AI output with source/certainty rules.
- `common.py` — `APIModel` base.

`TestimonyRead` exposes both `original_transcript` and `effective_transcript`.

## Migrations and seed

```powershell
uv run alembic upgrade head
uv run alembic revision --autogenerate -m "describe change"
uv run python -m app.db.seed
```

`app/db/seed.py` upgrades to head, then idempotently creates:

- `operator@example.com / operator123`
- `viewer@example.com / viewer123`
- case **Incident A - Shop Forecourt**
- witnesses `W001`, `W002`

## Tests

`backend/tests/`:

| File | Covers |
|---|---|
| `conftest.py` | Isolated SQLite DB, seeded accounts, mock providers, factories |
| `test_health.py` | Health and structured 404 |
| `test_phase1.py` | Auth, cases, witnesses, transcripts, media, permissions |
| `test_phase2.py` | Transcription, analysis, image roles, clarification, scene specs |
| `test_phase3.py` | Video eligibility, generation, retry, asset linkage |
| `test_phase4.py` | Event extraction, idempotency, timeline, proposed visibility |
| `test_phase5.py` | Correlation, guardrails, conflicts, corroboration, comparison, invalidation |
| `test_openrouter_adapters.py` | Live adapter contracts with in-memory HTTP transport |

Run:

```powershell
uv run pytest
uv run pytest tests/test_phase4.py -q
```

Tests never call paid providers; `conftest.py` forces mock mode.

## Adding an endpoint

1. Add/confirm the Pydantic schema in `app/schemas/`.
2. Add the service function in `app/services/`.
3. Add the route in the matching `app/api/routes/` module.
4. Choose the right permission dependency.
5. Add a test in the phase file that owns the area.
6. Update `docs/API.md`.

Keep routes thin:

```python
@router.get("/cases/{case_id}/thing", response_model=ThingRead)
def get_thing(
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> ThingRead:
    return thing_service.to_read(db, access)
```

## Adding a provider operation

1. Add the request/result dataclasses to the provider `base.py`.
2. Add the abstract method.
3. Implement it in the mock provider with a fixture.
4. Implement it in the live adapter.
5. Add a Pydantic contract in `app/schemas/ai.py` if the output is AI-generated.
6. Add contract tests, including an invalid-output case.
7. Keep services provider-agnostic.

## Current backend stubs

- `PROPOSE_UPDATE` job type has no dispatcher branch.
- No approval/rejection/version service.
- No audit-log read endpoint.
- S3-compatible storage is implemented in `app/providers/storage/s3.py`; set
  `STORAGE_PROVIDER=s3` and the `S3_*` settings.
- `VISION_PROVIDER` is not wired into a factory.
- Cross-witness `before`/`after`/`during`/`overlaps` relationships are not generated unless a
  temporal basis exists.
