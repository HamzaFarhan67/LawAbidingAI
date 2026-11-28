# Architecture Steering

## System shape

```text
Browser (Next.js)
   │  JSON over HTTPS (JWT bearer)
   ▼
FastAPI API  ──►  Services  ──►  Provider interfaces
   │                 │                 ├── Mock (default)
   │                 │                 └── Live (config-selected, verified per vendor)
   │                 ▼
   │            SQLAlchemy ──► PostgreSQL | SQLite
   │
   └──► StorageProvider ──► local disk | S3-compatible
```

Two deployable units only: `frontend` and `backend`. Database and storage are managed
services. No microservices, no message broker, no graph database.

## Request flow (happy path)

1. `POST /testimonies` stores the testimony row and the audio asset. Status `uploaded`.
2. `POST /testimonies/{id}/transcribe` enqueues a job, returns `202` immediately.
3. Worker: speech provider → transcript (original) → status `transcribed`.
4. `POST /testimonies/{id}/analyse` enqueues analysis of transcript + reference images.
5. Analysis produces scene data and, if needed, clarification questions.
6. Witness answers one question at a time via `POST /clarification/respond`.
7. `POST /generate-video` builds a scene specification version, enqueues video job.
8. Worker: video provider → MP4 asset → linked to testimony + scene spec version.
9. `POST /testimonies/{id}/propose-update` extracts events, correlates with the approved
   timeline, detects conflicts and writes a **pending** `timeline_update`.
10. Operator approves → single transaction applies staged rows, writes `timeline_version`,
    audit entries; rejection keeps the record and changes nothing approved.

All long operations return `202` and are polled. The frontend never blocks on AI work.

## Job model

`processing_jobs`: `id, case_id, testimony_id?, job_type, status, attempts, max_attempts,
error_code, error_message, payload, created_at, started_at, finished_at`.

Rules:
- One active job per `(testimony_id, job_type)` — enforced in the service and by a
  uniqueness guard, so double-clicks do not duplicate work.
- `attempts` is bounded (default 2). Failure is surfaced in the UI with a retry action.
- Jobs are idempotent: re-running analysis replaces the *draft* scene specification for the
  same input hash instead of appending duplicates.

## Data ownership and staging

The approved timeline is defined by rows with `approval_status = 'approved'`.

- Extraction creates `events`, `observations`, `event_relationships`, `conflicts` and
  `inferences` with `approval_status = 'proposed'` and a link to the update that owns them.
- The timeline query for viewers filters to `approved`.
- The operator's review screen renders the proposed rows.
- Approval flips statuses transactionally and records a version.
- Rejection flips them to `rejected`; rows are kept for audit and never shown as approved.

This avoids a second staging schema while keeping "nothing silent" true.

Do **not** delete proposed rows on rejection. Do **not** mutate approved rows during a
proposal. Changes to an approved event are expressed as a proposed patch (`updates` list)
applied at approval time and recorded in the version diff.

## Approval state machine

```text
pending ──approve──► approved ──► timeline_version created
   │
   └──reject──► rejected (immutable, audited)
```

Guarded by a conditional `UPDATE ... WHERE status = 'pending'`; a second approval attempt
returns `409`. Rejection requires a reason. Approval requires the operator role.

## Chronological ordering

`events.temporal_data` carries a typed shape, never a guessed timestamp:

```json
{
  "kind": "exact | approximate | range | relative | unknown",
  "label": "shortly after the argument",
  "start": "2026-10-31T20:05:00Z | null",
  "end": null,
  "precision": "minute | hour | day | none",
  "confidence": "explicit | inferred | uncertain | unknown"
}
```

Server computes `events.chronology_index` (float) on approval using, in order:
explicit/approximate anchors → `before`/`after` constraints → stable creation order.
Ties and unanchored events are returned in an `ordering_uncertain` group and rendered with
an "Order not established" label. The index is presentation metadata; it never implies a
fact.

## Provider boundaries

- `providers/` may import vendor SDKs. Nothing else may.
- Services consume typed results, never raw vendor payloads.
- Every AI result is validated by a Pydantic model before persistence.
- Raw model output is stored in `scene_specifications.model_metadata` / job payloads for
  audit, but is never rendered directly to users.

## Idempotency and concurrency

- Create testimony: client may send an `Idempotency-Key`; duplicate keys return the
  existing testimony.
- Video generation: unique guard on `(testimony_id, scene_specification_id, active status)`.
- Approval: conditional status update.
- Uploads: SHA-256 stored; identical file for the same testimony is reused.

## Transactions

Approval, version creation and audit write happen in one transaction. File writes happen
before the DB commit; an orphaned file is preferable to a DB row pointing at nothing.

## What we deliberately do not build

Event-sourcing framework, CQRS, graph DB, websocket fan-out, full RBAC engine,
multi-tenant org model, real-time collaboration, 3D engine.
