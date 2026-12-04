# Status, Gaps and Next Work

Snapshot: **4 December 2026**. This describes the code currently in the repository.

## Phase status

| Phase | Scope | State |
|---|---|---|
| 0 | Repository, toolchain, app scaffolds | complete |
| 1 | Auth, cases, witnesses, testimony intake, media | complete |
| 2 | Transcription, analysis, clarification, scene spec | complete |
| 3 | Individual video generation | complete |
| 4 | Event extraction, single-witness timeline | complete |
| 5 | Multi-witness correlation, conflicts, comparison | complete |
| 6 | Operator approval, versioning, audit | complete |
| 7 | UI polish, roles, presentation view | **complete** |
| 8 | Testing, deployment, demo | **complete** |

## What is built

### Foundation and access

- JWT login with bcrypt password hashes.
- Global operator and read-only viewer accounts.
- Case membership checks on every case-scoped route.
- Operator-only mutation paths enforced by the backend.
- Structured error contract and append-only audit rows.

### Cases and witnesses

- Create/list/read cases.
- Automatic operator membership on case creation.
- Register witnesses with automatic `W001`, `W002`, … identifiers.
- Case dashboard counts.

### Testimony intake

- Transcript-only, audio-only, or mixed intake.
- Original audio stored as an immutable media asset.
- Original transcript stored separately from append-only correction versions.
- Browser recording, audio upload and pasted transcripts through the add-testimony drawer.
- Deterministic demo fixtures selected by `scenario_key`.

### Multimodal analysis

- Async transcription through a mock or OpenRouter speech provider.
- Structured testimony analysis validated by Pydantic.
- Reference-image analysis with visible/interpretation separation.
- Clarification questions with forbidden-topic filtering and a configurable cap.
- One-at-a-time answers; unknown answers preserved.
- Versioned scene specifications with source and certainty on every attribute.
- Input-hash idempotency for analysis, scene specs and event extraction.

### Video

- Operator-triggered async generation.
- Active-job dedupe, attempt cap and retry.
- Mock FFmpeg provider that renders a real labelled MP4.
- OpenRouter video adapter behind configuration.
- Output linked to testimony, scene version and generation record.

### Events and timeline

- Event extraction with persisted actors, objects, action and location.
- Proposed `TimelineUpdate`, `Event`, `Observation` and `EventRelationship` rows.
- Idempotent re-extraction and superseding of pending updates.
- Combined, individual-witness and compare timeline read model.
- Witness lanes, event cards, detail panels, source excerpts, media and video links.
- Uncertain ordering band and neutral labels.

### Phase 5 correlation

- Operator-triggered `POST /api/testimonies/{id}/correlate` returning `202`.
- Candidate set: approved events plus other witnesses' pending proposed events.
- Six deterministic signals: actors, objects, action, location, timing, context.
- Match classes: `strong_match`, `possible_match`, `ambiguous_match`, `no_match`.
- Guardrails: opposite actions cap at possible; zero actor/object overlap caps at ambiguous.
- Strong matches written as reversible `related_to` links and merged by the read model.
- Possible/ambiguous matches written as `possibly_same_event` with distinct events.
- Conflict detection for action, direction, timeline and description differences, storing both
  excerpts and witness IDs.
- Corroboration stored as an `Inference` with label `Corroborated` and source type
  `ai_interpretation`.
- `requires_correlation` and upstream-update tracking; dependent rows are invalidated and
  correlation is recomputed when an upstream update is superseded.
- Comparison API aligned by event with `not_observed` cells, conflicts, corroboration and
  possible-match flags.
- Comparison view at `/cases/[caseId]/comparison` with witness selection and neutral badges.
- Shop correlation fixtures for `shop-w1` / `shop-w2`, including punch/push and north/east
  conflicts.

### Phase 6 approval and versioning

- Review queue, update detail, approve and reject endpoints (operator only, backend
  enforced).
- Approval flips the update's staged rows to `approved` in one transaction, creates the next
  numbered `timeline_version` with a snapshot, and writes `update.approved` and
  `version.created` audit entries.
- Guards: conditional status update (duplicate approval → 409), `correlation_required`,
  `upstream_update_pending` with blocking update IDs.
- Failure rolls back everything; the update stays pending with `last_error` and can be
  retried.
- Rejection requires a reason, keeps rows as `rejected`, never changes the approved timeline,
  and invalidates and recomputes other pending updates that depended on it.
- Strong-match links are approved as links; events stay separate and the read models merge
  them for display.
- Snapshots contain approved graph rows and media metadata only. Earlier versions never
  change. Version detail includes a diff against the previous version.
- `GET /timeline` reports the current version.
- Audit read API with metadata scrubbing.
- Frontend: Review and History nav items, review queue, update review page (summary →
  "Review details" → approve/reject), version list, read-only version snapshot, version line
  on the timeline header.

### Phase 7 presentation and roles

- `PATCH /api/media/{asset_id}/presentation` lets a case operator approve or unapprove a
  generated illustrative clip. Only `generated_video` assets are presentable; decisions are
  audited.
- `GET /api/cases/{case_id}/timeline?presentation=true` returns approved events only and
  limits media to presentation-approved generated videos. The flag overrides
  `include_proposed`, so operators cannot leak drafts into presentation.
- `/cases/[caseId]/present` is a focused, jury-facing view: one event at a time, attributed
  witness excerpts, approved clips, keyboard navigation (arrows, Home/End) and neutral
  uncertainty/discrepancy badges. The shell hides review, processing, versions and operator
  actions in this mode.
- POV Studio shows an operator-only presentation toggle for the current clip.
- The timeline header links to presentation mode for operators and viewers alike.
- Viewer access remains read-only; every mutation is enforced by the backend.
- The shell carries a global notice that the tool organises accounts and does not determine
  what happened. The timeline detail panel is a labelled dialog and closes on Escape.

### Phase 8 delivery

- GitHub Actions CI: backend `ruff` + `pytest`; frontend `typecheck`, `lint` and `build`.
- Backend and frontend Dockerfiles plus a full-stack `docker-compose.yml`
  (Postgres, migrations on start, media volume, health checks).
- `scripts/demo_smoke.py`: non-destructive end-to-end smoke check against a running API.
- Submission checklist in [`SUBMISSION.md`](SUBMISSION.md).

## Verification status

| Check | Result |
|---|---|
| `uv run pytest` | 92 passed |
| `uv run pytest tests/test_phase7.py -q` | 4 passed |
| `uv run ruff check app tests` | clean |
| `npm run typecheck` | clean |
| `npm run build` | passes |
| `npm run lint` | 0 errors, 3 expected font warnings |

## Known gaps

### Product

- Approval is all-or-nothing per update; there is no per-item approval.
- **Mutual dependency.** If W001 is correlated after W002 was extracted, each pending update
  can list the other as upstream, and both are blocked with `upstream_update_pending`.
  Rejecting one releases the other (its links are recomputed). Correlating witnesses in order
  avoids this.
- Approval does not recompute `chronology_index`; ordering stays the witness-described
  sequence.
- There is no audit UI yet; the audit API is operator-only.
- Presentation mode shows approved events only, but the operator toggle in POV Studio is
  exposed for the current clip; earlier clips are approved through the API or by regenerating.
- Judge/lawyer/jury roles are defined but behave as viewer; only operator/viewer are seeded.
- `/login` is outside the authenticated shell.

### Timeline and correlation

- Strong matches are merged for display through a reversible link; the database rows are not
  physically merged, including after approval.
- Cross-witness `before`/`after`/`during`/`overlaps` relationships are not generated unless a
  future implementation establishes temporal basis. `possibly_same_event` and
  `conflicts_with` are generated.
- Ordering still uses the witness-described event sequence, not parsed absolute timestamps.
- Correlation results are deterministic in mock mode; live decisions depend on the configured
  OpenRouter model.
- Auto-recompute after an upstream supersede runs synchronously in the extraction worker; this
  is acceptable for the demo but should move to a queued worker for larger cases.

### Backend

- `PROPOSE_UPDATE` remains an enum value with no worker branch.
- `VISION_PROVIDER` is not read by the provider factory; image analysis uses `VISION_MODEL`.
- Local disk is the default; the S3-compatible provider is implemented for Cloudflare R2,
  AWS S3 and MinIO. The hosted deployment uses Neon PostgreSQL and R2 storage.
- No case archive endpoint, membership management or delete flows.
- No idempotency-key handling, pagination or rate limiting.
- Correlation failure stores the error and an audit row, but not the raw provider payload.
- No database backup/retention policy.

### Frontend

- Some design-fidelity fields have no backend support (case reference, practice area, witness
  role/email/phone, exhibit metadata).
- POV schematic and telemetry are illustrative; the generated MP4 is the real output.
- Polling is ad hoc; no shared polling layer or SSE.
- No client-side test suite; only type-check, lint and build.

### Security and operations

- JWT is stored in `localStorage`; no refresh tokens or httpOnly cookies.
- Docker Compose is the reference deployment, not a hardened production platform. It uses
  a local media volume and a single Uvicorn process.
- CI covers tests, lint and build, but there is no dependency-audit automation or image
  scanning.

## Future work

1. Per-item approval rather than all-or-nothing updates.
2. A queued worker for correlation recompute and video polling.
3. Database backups and retention policy.
4. Audit UI and membership management.
5. Client-side component tests and accessibility automation.
6. Judge/lawyer/jury accounts with narrower case grants.

## Demo readiness

The project is demo-ready offline with mock providers:

- FFmpeg is required for the mock video provider; the backend image installs it.
- No API key or credits are required in mock mode.
- The seed creates the shop case with two witnesses.
- `case-files/` provides a six-witness wedding case for a richer demo.
- The full flow runs: extract and correlate W001 → approve V1 → extract and correlate W002
  → approve V2 → open V1 and V2 in History.
- For a live 20-second clip, set `VIDEO_PROVIDER=openrouter`,
  `VIDEO_MODEL=bytedance/seedance-2.5-flash`, `OPENROUTER_VIDEO_DURATION=20` and
  `OPENROUTER_VIDEO_RESOLUTION=720p`. Restart the backend after changing `.env`.
- `python scripts/demo_smoke.py` verifies health, sign-in, case access and presentation mode
  without writing data.
