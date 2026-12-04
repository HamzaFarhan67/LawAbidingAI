# Architecture

This document describes the system that exists today. For requirements and future phases, see
[`PROJECT_SPEC.md`](PROJECT_SPEC.md). For every table and enum, see
[`DATA_MODEL.md`](DATA_MODEL.md).

## System shape

```mermaid
flowchart LR
    Browser["Browser<br/>Next.js 16 + React 19"] -->|"JSON + JWT<br/>/api/*"| API["FastAPI<br/>Python 3.11"]
    API --> Services["Service layer"]
    Services --> DB[("SQLAlchemy<br/>SQLite or PostgreSQL")]
    Services --> Storage["StorageProvider<br/>local disk"]
    Services --> Jobs["ProcessingJob<br/>+ BackgroundTasks"]
    Jobs --> LLM["LLMProvider<br/>mock or OpenRouter"]
    Jobs --> Speech["SpeechProvider<br/>mock or OpenRouter"]
    Jobs --> Video["VideoProvider<br/>mock FFmpeg or OpenRouter"]
    Services --> Audit["audit_logs"]
```

Two deployable units only: `frontend/` and `backend/`. There is no Redis, Celery, message
broker, graph database or worker service. Background work uses FastAPI `BackgroundTasks` and a
database-backed job table.

## Runtime components

| Component | Responsibility |
|---|---|
| Next.js app | Auth session, screens, polling, authenticated media playback |
| FastAPI app | HTTP API, validation, authorisation, orchestration |
| Service layer | Business rules, transactions, status transitions |
| SQLAlchemy models | Relational persistence |
| Provider adapters | Replaceable LLM, speech, video and storage integrations |
| Background jobs | Long-running transcription, analysis, video generation, event extraction |
| Local storage | Audio, reference images and generated videos behind authenticated endpoints |
| Audit log | Append-only record of consequential actions |

## Request and job lifecycle

```mermaid
sequenceDiagram
    participant UI as Browser
    participant API as FastAPI
    participant DB as Database
    participant Job as Background job
    participant P as Provider

    UI->>API: POST /api/testimonies/{id}/analyse
    API->>DB: create ProcessingJob (queued)
    API-->>UI: 202 JobRead
    API->>Job: BackgroundTasks.add_task(run_job)
    Job->>DB: job running, testimony analysing
    Job->>P: analyse_testimony()
    P-->>Job: validated TestimonyAnalysis
    Job->>DB: analysis row + clarification questions + status
    UI->>API: GET /api/testimonies/{id}
    API-->>UI: current status
```

Rules:

- Long operations return `202` immediately.
- The worker opens its own session and runs outside the request transaction.
- Failures are recorded on the job and the testimony; they are never silently swallowed.
- Active jobs are deduplicated by `(testimony_id, job_type)`.
- A failed job can be retried up to `max_attempts`; the latest failed job is reused.

## Main workflow

```mermaid
flowchart TD
    A[Create case] --> B[Register witness]
    B --> C[Create testimony]
    C --> D{Transcript or audio?}
    D -->|Audio only| E[Transcribe]
    D -->|Transcript| F[Analyse]
    E --> F
    F --> G{Clarification questions?}
    G -->|Yes| H[Answer one at a time]
    H --> F2[Rebuild analysis / continue]
    G -->|No| I[Build scene specification]
    F2 --> I
    I --> J[Generate witness video]
    J --> K[Extract events]
    K --> C2[Correlate against approved<br/>and other proposed events]
    C2 --> L[Proposed TimelineUpdate<br/>events, links, conflicts, corroboration]
    L --> M[Timeline + comparison read models<br/>operator preview]
    M -. Phase 6 .-> N[Operator approval<br/>version history]
```

Implemented through **event extraction, correlation and operator preview**. Approval and
versioning are not built yet.

## Testimony status machine

Defined in `backend/app/services/testimony_state.py`.

```text
draft ─────────────► uploaded ─────────► transcribing ─────► transcribed
  │                     │                      │                  │
  │                     └──────────────────────┴──► transcription_failed
  │                                                                │
  └──────────────────────────────────────────────────────────► analysing
                                                                   │
                    ┌──────────────────────────────────────────────┤
                    ▼                                              ▼
             awaiting_clarification                         analysis_failed
                    │                                              │
                    └──────────────► ready_for_generation ◄────────┘
                                             │
                                             ▼
                                         generating
                                             │
                              ┌──────────────┴──────────────┐
                              ▼                             ▼
                          completed                 generation_failed
```

Transitions are validated. An invalid transition raises `409 invalid_status_transition`.

## Job status machine

```text
queued ──► running ──► succeeded
              │
              └──────► failed (retryable until max_attempts)
```

Job types: `transcribe`, `analyse`, `generate_video`, `extract_events`.
`propose_update` exists in the enum but has no worker implementation yet.

## Video generation states

```text
queued ──► running ──► succeeded
              │
              └──────► failed (retry until max_attempts)
```

A succeeded video is a new `media_assets` row of type `generated_video`. Previous outputs are
never overwritten. One successful generation per `(testimony, scene specification version)`;
a new scene version is required for another output.

## Clarification rules

- The analysis job proposes questions.
- A regex guard drops forbidden topics (motive, truthfulness, guilt, credibility, legal
  meaning, proof).
- Questions are capped by `MAX_CLARIFICATION_QUESTIONS` (default 4).
- Questions are answered one at a time in sequence.
- Answers are append-only. Unknown answers are detected (`I don't remember`, `I didn't see
  that`, etc.) and stored with `answer_kind=unknown`.
- The testimony becomes `ready_for_generation` when no questions remain.

## Scene specification

- Requires an analysis record.
- Requires all clarification questions to be answered.
- Produces a versioned, Pydantic-validated `SceneSpecification`.
- Every attribute carries `source_type` and `certainty`.
- Explicit testimony attributes require an excerpt; inferred attributes require an explanation;
  AI interpretation can never be labelled explicit.
- Re-building with an unchanged input hash returns the existing version instead of duplicating.
- Reference images are captured in `source_references` with usage role and SHA-256.

## Provider abstraction

Each provider family has an interface, a factory and mock/live implementations.

| Family | Interface | Implementations | Default |
|---|---|---|---|
| LLM | `LLMProvider` | `MockLLMProvider`, `OpenRouterLLMProvider` | mock |
| Speech | `SpeechProvider` | `MockSpeechProvider`, `OpenRouterSpeechProvider` | mock |
| Video | `VideoProvider` | `MockFFmpegVideoProvider`, `OpenRouterVideoProvider` | mock |
| Storage | `StorageProvider` | `LocalStorageProvider` | local |

LLM operations: testimony analysis, image analysis, clarification planning, scene
specification, event extraction, event correlation and conflict detection.

Selection:

- `PROVIDER_MODE=mock` forces every family to its mock.
- `PROVIDER_MODE=live` uses the per-family `*_PROVIDER` setting.
- Missing keys or model IDs raise `501` with a user-facing message.
- Tests force mock mode in `backend/tests/conftest.py`.

Image analysis currently runs through the **LLM provider** using `VISION_MODEL`; the
`VISION_PROVIDER` environment variable is present but not yet used by the provider factory.

Mock behaviour is deterministic and fixture-driven. `scenario_key` on a testimony selects a
fixture directory; otherwise `backend/app/providers/mock/scenarios.py` resolves one from the
witness identifier or transcript hints.

## Chronological timeline read model

`GET /api/cases/{id}/timeline` builds a rendered shape rather than exposing raw tables.

```text
TimelineResponse
  case
  version            (always null until Phase 6)
  proposed           (true if any visible row is proposed)
  view
  lanes[]            one per witness
  groups[]           event + observations + media + conflicts + relationships
```

Rules:

- Only `approved` rows are visible by default.
- Case operators may pass `include_proposed=true`; viewers cannot.
- Events with no visible observations are skipped.
- Events are ordered by `chronology_index`, then title. Established ordering comes before
  uncertain ordering.
- `chronology_index` currently comes from the witness-described event sequence, not parsed
  clock times. Exact/approximate times influence the label but not absolute cross-witness
  ordering.
- Media is attached by testimony: audio, reference images and generated videos for the
  observations on that event.
- Conflict, relationship and inference rows render for that event when present.
- Strong matches (`match_class=strong_match`) are collapsed for display through a union-find
  over `related_to` links. The underlying events and observations remain separate and
  reversible.

## Phase 5 correlation pipeline

`POST /api/testimonies/{id}/correlate` enqueues a `correlate_events` job.

1. Require a pending owning update and extracted events.
2. Candidate set = approved events + other testimonies' pending proposed events. Exclude the
   source testimony and rejected/superseded updates.
3. Compute actor, object, action, location, temporal and context signals for every pair.
4. Ask the LLM provider for match decisions; fall back to deterministic classification when a
   pair is not covered by a fixture.
5. Apply guardrails: opposite actions cap at possible; zero actor/object overlap caps at
   ambiguous; only one strong match may remain per source event.
6. Write proposed relationships, conflicts and corroboration inferences owned by the source
   update. Never mutate approved rows.
7. Update the update summary and audit the result.

Corroboration is stored in `inferences` with `kind='corroboration'`,
`label='Corroborated'` and `source_type='ai_interpretation'`.

Dependency handling: every correlation row records `upstream_update_ids`. When an upstream
update is superseded, dependent rows are deleted, the owning update is marked
`requires_correlation`, and correlation is recomputed by the extraction worker.


## Proposed vs approved timeline staging

```text
Extraction
  ├── Event(approval_status="proposed")
  ├── Observation(approval_status="proposed")
  ├── EventRelationship(approval_status="proposed")
  └── TimelineUpdate(status="pending")

Timeline query
  ├── viewer:  approval_status = approved
  └── operator: approved + proposed (only with include_proposed=true)

Phase 6 (not built)
  ├── approve  → flip statuses, create version, audit
  └── reject   → keep rows, mark rejected, audit
```

This staging design is intentional: no separate staging database, and no silent mutation of
approved rows. It is not yet exposed through approval endpoints.

## Authentication and authorisation

- `POST /api/auth/login` returns an HS256 JWT.
- Passwords are bcrypt hashes (72-byte limit).
- Case access requires a `case_memberships` row.
- Global `operator` may create cases.
- Case-scoped `operator` may mutate witnesses, testimonies, media and processing.
- `viewer` is read-only and covers judge/lawyer for now.
- Backend dependencies enforce access on every case-scoped route.
- Non-members receive `404` for cases they cannot see.
- Frontend hiding is only cosmetic; the backend is the boundary.

The frontend stores `{token, user}` in `localStorage`. This is a prototype trade-off; no refresh
tokens, httpOnly cookies or token rotation exist.

## Storage and media

- `LocalStorageProvider` writes under `MEDIA_ROOT` (`backend/var/media` by default).
- Keys look like `cases/{case_id}/{asset_type}/{uuid}{ext}`.
- Files are outside the web root and served only through
  `GET /api/media/{id}/content` after a membership check.
- Upload validation uses magic bytes, not the declared MIME type.
- Limits: `MAX_UPLOAD_MB` (25), `MAX_IMAGES_PER_TESTIMONY` (6).
- Identical files for the same testimony and asset type are deduplicated by SHA-256.
- Reference images carry a usage role: `environment_reference`, `evidence_reference` or
  `context_reference`.
- The S3-compatible provider supports Cloudflare R2, AWS S3 and MinIO. Buckets stay private;
  media is served only through the authenticated API.

## Idempotency and cost control

| Operation | Guard |
|---|---|
| Testimony creation | Service-level; no idempotency key yet |
| Transcription / analysis / video / event extraction | Active job per testimony+type |
| Analysis | Input hash; previous analysis row is replaced |
| Scene specification | Input hash; unchanged input returns existing version |
| Event extraction | Input hash; unchanged input returns existing update |
| Media upload | SHA-256 dedupe per testimony and asset type |
| Video generation | One active job per scene; one success per scene version |
| Retries | Bounded by `max_attempts` |

## Known architectural gaps

- Phase 6 approval, timeline versions and audit UI are not implemented.
- `TimelineVersionRead` exists in the API schema, but there is no version table or endpoint.
- `PROPOSE_UPDATE` is an enum value without a worker branch.
- `VISION_PROVIDER` is not wired to the factory.
- No presentation approval endpoint or jury view.
- No SSE/WebSocket; the frontend polls or reloads.
- Exact timestamp ordering across witnesses is not implemented.
- Cross-witness `before`/`after`/`during`/`overlaps` relationships are not generated unless a
  temporal basis is established.
- Audit rows exist but there is no audit API.
