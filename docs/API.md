# API Reference

Base URL: `http://localhost:8000/api`

Interactive docs: <http://localhost:8000/docs>  
OpenAPI JSON: <http://localhost:8000/openapi.json>

## Conventions

- JSON in, JSON out, except media upload (multipart) and media content (binary).
- Authenticated routes require `Authorization: Bearer <token>`.
- Errors use:

  ```json
  { "detail": { "code": "operator_required", "message": "This action requires the case operator role." } }
  ```

  Validation errors add `field` and `errors`.
- Long-running operations return `202` with a `JobRead`.
- There is no rate limiting, pagination or idempotency-key handling yet.
- Case-scoped reads return `404` (not `403`) when the user is not a member, so case existence is
  not leaked.

## Authentication

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/login` | none | Exchange email/password for a JWT |
| GET | `/auth/me` | bearer | Current user |

### POST `/auth/login`

```json
{ "email": "operator@example.com", "password": "operator123" }
```

Response:

```json
{
  "access_token": "eyJ...",
  "token_type": "bearer",
  "user": {
    "id": "…",
    "name": "Case Operator",
    "email": "operator@example.com",
    "role": "operator",
    "is_active": true,
    "created_at": "2026-11-30T…"
  }
}
```

Tokens are HS256 and expire after `ACCESS_TOKEN_MINUTES` (default 480).

## Health and service

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | none | Service, version, environment and DB status |
| GET | `/` (no `/api`) | none | Service metadata and docs link |

## Cases

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/cases` | global operator | Create a case and operator membership |
| GET | `/cases` | any authenticated | List cases the user is a member of |
| GET | `/cases/{case_id}` | case member | Case detail with counts and membership role |

`POST /cases` body:

```json
{ "title": "Incident A - Shop Forecourt", "description": "Fictional demonstration incident." }
```

`CaseRead`:

```json
{
  "id": "…",
  "title": "…",
  "description": "…",
  "status": "active",
  "created_at": "…",
  "updated_at": "…",
  "witness_count": 2,
  "testimony_count": 0,
  "role": "operator"
}
```

## Witnesses

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/cases/{case_id}/witnesses` | case operator | Register a witness |
| GET | `/cases/{case_id}/witnesses` | case member | List witnesses |
| GET | `/witnesses/{witness_id}` | case member | Witness detail |

Body: `{ "display_name": "Witness 1" }` (optional). Identifiers are assigned automatically as
`W001`, `W002`, … per case.

## Testimonies

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/witnesses/{witness_id}/testimonies` | case operator | Create testimony |
| GET | `/witnesses/{witness_id}/testimonies` | case member | List a witness's testimonies |
| GET | `/cases/{case_id}/testimonies` | case member | List a case's testimonies |
| GET | `/testimonies/{testimony_id}` | case member | Testimony detail with transcript versions |
| POST | `/testimonies/{testimony_id}/transcript-corrections` | case operator | Append a transcript version |

### POST `/witnesses/{witness_id}/testimonies`

```json
{
  "transcript": "I was standing outside the shop…",
  "scenario_key": "shop-w1"
}
```

Both fields are optional, but at least one of transcript/audio must exist before later
processing. `scenario_key` is demo-only and selects deterministic mock fixtures.

If a transcript is supplied:

- `transcript_version=1`, `transcript_status=available`, `processing_status=transcribed`;
- a `transcript_versions` row with `is_original=true` is created.

If not, the testimony starts as `draft`. Uploading audio moves it to `uploaded`.

### Transcript correction

```json
{ "text": "I was outside the convenience shop when the car arrived." }
```

Returns the new `TranscriptVersionRead`. The original `testimony.transcript` is unchanged.

## Media

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/testimonies/{testimony_id}/media` | case operator | Upload audio or reference image |
| GET | `/testimonies/{testimony_id}/media` | case member | List media metadata |
| GET | `/media/{asset_id}` | case member | Media metadata |
| GET | `/media/{asset_id}/content` | case member | Authenticated file bytes |

Multipart fields:

| Field | Required | Notes |
|---|---|---|
| `file` | yes | Max `MAX_UPLOAD_MB` (25 MB) |
| `asset_type` | yes | `audio` or `reference_image` |
| `usage_role` | no | Images only: `environment_reference`, `evidence_reference`, `context_reference` |

Validation:

- Audio: WebM, WAV, MP3, M4A, OGG — detected by magic bytes.
- Images: JPEG, PNG, WebP — detected by magic bytes.
- Reference images: max `MAX_IMAGES_PER_TESTIMONY` (6).
- Identical files for the same testimony/type are deduplicated by SHA-256.
- Uploading the first audio sets `original_audio_asset_id` and moves the testimony to `uploaded`.

`MediaAssetRead` includes a computed `content_url` (`/api/media/{id}/content`). The content
endpoint is the only supported way to read file bytes.

## Processing

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/testimonies/{testimony_id}/transcribe` | case operator | Queue transcription (202) |
| POST | `/testimonies/{testimony_id}/analyse` | case operator | Queue analysis (202) |
| GET | `/testimonies/{testimony_id}/analysis` | case member | Latest analysis |

Both POSTs return `JobRead`:

```json
{
  "id": "…",
  "testimony_id": "…",
  "job_type": "analyse",
  "status": "queued",
  "attempts": 0,
  "max_attempts": 2,
  "error_code": null,
  "error_message": null,
  "created_at": "…",
  "started_at": null,
  "finished_at": null
}
```

Behaviour:

- Transcription requires `original_audio_asset_id` and no existing transcript.
- Analysis requires an effective transcript.
- Repeat calls return the active job instead of creating a duplicate.
- Failures are recorded on the job and testimony; retry uses the same job until
  `max_attempts`.

## Clarification

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/testimonies/{testimony_id}/clarification` | case member | Questions, answers and current question |
| POST | `/testimonies/{testimony_id}/clarification/respond` | case operator | Answer one question |

Response shape:

```json
{
  "testimony_id": "…",
  "status": "awaiting",
  "answered_count": 0,
  "total_count": 1,
  "current_question": {
    "id": "…",
    "sequence": 1,
    "key": "which_person",
    "text": "Which person pushed the other?",
    "status": "pending",
    "answer": null
  },
  "questions": []
}
```

Body:

```json
{ "answer": "I did not see that.", "question_id": "optional-id" }
```

If `question_id` is omitted, the first pending question is used. Unknown-style answers are
stored with `answer_kind=unknown` and must remain unknown.

## Scene specifications

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/testimonies/{testimony_id}/scene-specifications` | case member | List versions (newest first) |
| GET | `/testimonies/{testimony_id}/scene-specifications/latest` | case member | Latest version or 404 |
| POST | `/testimonies/{testimony_id}/scene-specifications` | case operator | Build a version (201) |

Requirements:

- analysis exists,
- no pending clarification questions.

If the input hash is unchanged, the existing version is returned. Otherwise a new version is
created. The response contains `specification`, `source_references`, `provider_metadata` and
`version`.

## Video generation

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/testimonies/{testimony_id}/generate-video` | case operator | Queue generation (202) |
| GET | `/testimonies/{testimony_id}/generation-status` | case member | Latest generation |
| GET | `/testimonies/{testimony_id}/video-generations` | case member | Generation history |

`VideoGenerationRead`:

```json
{
  "id": "…",
  "testimony_id": "…",
  "scene_specification_id": "…",
  "status": "queued",
  "attempts": 0,
  "max_attempts": 2,
  "provider": "mock-ffmpeg",
  "model": "storyboard-v1",
  "parameters": {},
  "provider_job_id": null,
  "error_message": null,
  "output_asset_id": null,
  "job_id": "…",
  "created_at": "…",
  "started_at": null,
  "finished_at": null,
  "content_url": null
}
```

Rules:

- Requires a scene specification and a testimony in `ready_for_generation`,
  `generation_failed` or `completed`.
- One active generation per scene version.
- One successful output per scene version; build a new version to generate again.
- Retry reuses the failed generation until `max_attempts`.
- A successful output is a `generated_video` media asset; `content_url` becomes available.

## Events

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/testimonies/{testimony_id}/extract-events` | case operator | Queue event extraction (202) |
| GET | `/testimonies/{testimony_id}/events` | case member | Events for that testimony |

Extraction requires an effective transcript. It creates a pending `TimelineUpdate` and
`proposed` events/observations. Re-running with unchanged input is idempotent. A new transcript
version supersedes the previous pending update.

## Correlation

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/testimonies/{testimony_id}/correlate` | case operator | Queue correlation (202) |

Requires a pending event-extraction update with events. Returns `JobRead` with
`job_type="correlate_events"`. An active job is returned instead of creating a duplicate.
Missing events returns `422 events_required`; exhausted retries return `409`.

Correlation compares the source testimony against approved events plus other witnesses'
pending proposed events. Output is always proposed:

- strong match → reversible `related_to` link with `match_class="strong_match"`;
- possible/ambiguous → `possibly_same_event`;
- conflict → `Conflict` plus `conflicts_with`;
- corroboration → `Inference` with label `Corroborated`.

## Comparison

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/cases/{case_id}/comparisons` | case member | Align two or more witnesses by event |

Query parameters:

| Param | Required | Notes |
|---|---|---|
| `witness_ids` | yes | Comma-separated case witness IDs; at least two |
| `include_proposed` | no | Honoured only for case operators |

Fewer than two witnesses → `422 comparison_requires_two_witnesses`.
A witness outside the case → `404 witness_not_found`.
Viewers always receive approved rows only.

Response (abridged):

```json
{
  "case_id": "…",
  "case_title": "…",
  "witnesses": [
    { "id": "…", "identifier": "W001", "display_name": "Witness 1" }
  ],
  "include_proposed": true,
  "rows": [
    {
      "event_id": "…",
      "title": "The two men argue",
      "summary": "…",
      "time_label": "Then",
      "ordering": "established",
      "chronology_index": 3.0,
      "proposed": true,
      "possible_match": false,
      "possible_match_event_id": null,
      "observations": [
        {
          "witness_id": "…",
          "witness_identifier": "W001",
          "state": "observed",
          "observation_id": "…",
          "description": "…",
          "excerpt": "…",
          "certainty": "explicit",
          "source_type": "original_testimony"
        },
        {
          "witness_id": "…",
          "witness_identifier": "W002",
          "state": "not_observed",
          "observation_id": null,
          "description": null,
          "excerpt": null,
          "certainty": null,
          "source_type": null
        }
      ],
      "conflicts": [],
      "corroborated": true,
      "inferences": []
    }
  ]
}
```

## Status codes

## Timeline

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/cases/{case_id}/timeline` | case member | Combined, witness or compare read model |

Query parameters:

| Param | Values | Default | Notes |
|---|---|---|---|
| `view` | `combined`, `witness`, `compare` | `combined` | Invalid values return 422 |
| `witness_ids` | comma-separated UUIDs | empty | Used by witness/compare views |
| `include_proposed` | `true` / `false` | `false` | Honoured only for case operators |

Response (abridged):

```json
{
  "case": { "id": "…", "title": "…" },
  "version": null,
  "proposed": true,
  "view": "combined",
  "lanes": [
    { "witness_id": "…", "identifier": "W001", "display_name": "Witness 1" }
  ],
  "groups": [
    {
      "chronology_index": 1.0,
      "ordering": "established",
      "time_label": "Shortly after the argument",
      "event": {
        "id": "…",
        "title": "…",
        "summary": "…",
        "actors": ["a man"],
        "objects": ["car"],
        "action": "A man got out of the car.",
        "temporal_data": {},
        "location_data": {},
        "chronology_index": 1.0,
        "approval_status": "proposed"
      },
      "observations": [
        {
          "id": "…",
          "witness_id": "…",
          "witness_identifier": "W001",
          "witness_display_name": "Witness 1",
          "testimony_id": "…",
          "description": "…",
          "excerpt": "…",
          "certainty": "explicit",
          "source_type": "original_testimony",
          "actors": ["a man"],
          "objects": ["car"],
          "action": "A man got out of the car.",
          "temporal_data": {},
          "spatial_data": {}
        }
      ],
      "media": [],
      "conflicts": [],
      "relationships": [],
      "inferences": [],
      "has_video": false,
      "has_conflict": false,
      "corroborated": false,
      "source_count": 1,
      "proposed": true
    }
  ]
}
```

`version` is always `null` until Phase 6 adds versioning. Viewer requests always exclude
proposed rows, even if `include_proposed=true` is supplied.

## Status codes

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 202 | Accepted; background job queued |
| 400 | Malformed request or invalid storage key |
| 401 | Missing/invalid/expired token |
| 403 | Authenticated but not allowed |
| 404 | Not found, or case not visible to this user |
| 409 | Invalid state transition, duplicate/complete clarification, retry limit |
| 413 | Upload exceeds limit |
| 422 | Validation error or unsupported file/asset type |
| 500 | Unhandled error (no stack trace exposed) |
| 501 | Provider not available in this build |

## Not implemented yet

The following are described in the product spec but have no endpoints in this build:

- Proposed-update listing, approval and rejection
- Timeline versions and version diffs
- Audit-log read API
- Presentation approval and jury view
- Case archive and membership management
- Testimony/media deletion
