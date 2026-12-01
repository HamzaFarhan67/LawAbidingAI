# Status, Gaps and Next Work

Snapshot: **1 December 2026**. This describes the code currently in the repository.

## Phase status

| Phase | Scope | State |
|---|---|---|
| 0 | Repository, toolchain, app scaffolds | complete |
| 1 | Auth, cases, witnesses, testimony intake, media | complete |
| 2 | Transcription, analysis, clarification, scene spec | complete |
| 3 | Individual video generation | complete |
| 4 | Event extraction, single-witness timeline | complete |
| 5 | Multi-witness correlation, conflicts, comparison | **not started** |
| 6 | Operator approval, versioning, audit UI | **not started** |
| 7 | UI polish, roles, presentation view | **not started** |
| 8 | Testing, deployment, demo | **in progress** |

## What is built

### Foundation and access

- JWT login with bcrypt password hashes.
- Global operator and read-only viewer accounts.
- Case membership checks on every case-scoped route.
- Operator-only mutation paths enforced by the backend.
- Structured error contract.
- Audit rows for case, witness, testimony, media, transcription, analysis, scene, video and
  event actions.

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
- Reference-image usage roles and limits.
- Clarification questions with forbidden-topic filtering and a configurable cap.
- One-at-a-time answers; unknown answers preserved.
- Versioned scene specifications with source and certainty on every attribute.
- Input-hash idempotency for analysis, scene specs and event extraction.

### Video

- Operator-triggered async generation.
- Active-job dedupe, attempt cap and retry.
- Mock FFmpeg provider that renders a real labelled MP4 from storyboard cards or up to three
  reference images.
- OpenRouter video adapter behind configuration.
- Output linked to testimony, scene version and generation record.
- Previous outputs preserved.

### Events and timeline

- Event extraction from a testimony.
- Proposed `TimelineUpdate`, `Event`, `Observation` and `EventRelationship` rows.
- Idempotent re-extraction and superseding of pending updates.
- Combined, individual-witness and compare timeline read model.
- Witness lanes, event cards, detail panels, source excerpts, media and video links.
- Uncertain ordering band and neutral labels.
- Proposed rows visible only to operators; approved-only for viewers.

## Verification status

| Check | Result |
|---|---|
| `uv run pytest` | 56 passed |
| `uv run pytest tests/test_phase4.py -q` | 9 passed |
| `uv run ruff check app tests` | clean |
| `npm run typecheck` | clean |
| `npm run build` | passes, 16 routes |
| `npm run lint` | 0 errors, 4 warnings |

Lint warnings:

- unused `ProcessingActions` import in the testimony page;
- expected Google Fonts warnings in `app/layout.tsx` (see `AGENTS.md`).

## Known gaps

### Product

- **Phase 5 is absent.** No cross-witness event matching, observation linking, temporal
  relationships, conflict detection, corroboration classification or comparison UI.
- **Phase 6 is absent.** No approval/rejection endpoints, review queue, timeline versions,
  version diffs or audit read API. The `TimelineUpdate` and `approval_status` staging design
  exists, but nothing flips a row to approved.
- **Phase 7 is absent.** No jury/presentation view and no endpoint to toggle
  `media_assets.presentation_approved`.
- Judge/lawyer/jury roles are defined but behave as viewer; only operator/viewer are seeded.
- `/login` is outside the authenticated shell and still uses the earlier token styling.

### Timeline

- Ordering uses the witness-described event sequence (`chronology_index`), not parsed absolute
  timestamps. The timeline label may show an approximate time, but cross-witness ordering is not
  computed from those times.
- Only one observation is created per extracted event. There is no many-to-many correlation.
- Relationships created by extraction are only `before` links between consecutive events from
  the same testimony.
- Conflict rows render if present, but no service creates them.
- `timeline.version` is always `null`.

### Backend

- `PROPOSE_UPDATE` exists as a job type but has no worker branch.
- `VISION_PROVIDER` is in settings/env but not read by the provider factory; image analysis uses
  the LLM adapter and `VISION_MODEL`.
- Only local storage is implemented. Selecting `s3` returns `501`.
- No audit-log read endpoint.
- No case archive endpoint, membership management or delete flows.
- No idempotency-key handling for testimony creation.
- No pagination, filtering or rate limiting on list endpoints.
- Analysis re-runs delete the previous analysis row; only the latest is retained.
- No database backup/retention policy.

### Frontend

- Some design-fidelity fields have no backend support (case reference, practice area, witness
  role/email/phone, exhibit metadata). They must not be presented as persisted facts.
- POV schematic and telemetry are illustrative; only the generated MP4 is real output.
- Polling is ad hoc (`ExtractEvents` loops; other screens refresh on action). No shared polling
  layer or SSE.
- Login and root redirect are outside the new shell.
- No client-side test suite; only type-check, lint and build.

### Security and operations

- JWT is stored in `localStorage`; no refresh tokens or httpOnly cookies.
- No deployment manifests beyond `docker-compose.yml` for PostgreSQL.
- No CI pipeline.
- No public demo environment configuration in the repo.
- No secret scanning or dependency audit automation.

## Next work

### Phase 5 — Multi-witness correlation

1. Build deterministic correlation features (actors, actions, objects, location, time overlap,
   context).
2. Add an LLM correlation operation with `strong_match`, `possible_match`, `ambiguous_match`,
   `no_match`.
3. Add guardrails: only `strong_match` may attach to an existing event; opposite actions stay
   separate.
4. Add conflict detection across linked observations.
5. Add corroboration classification without presenting it as proof.
6. Add the witness comparison view and uncertain-match review UI.

### Phase 6 — Approval and versioning

1. Add `timeline_versions` and the approval application transaction.
2. Add pending-update list/detail/approve/reject endpoints.
3. Enforce duplicate-approval protection and rollback.
4. Add version snapshots and diffs.
5. Add audit read API and review queue UI.
6. Flip proposal rows to approved only inside the transaction.

### Phase 7 — Presentation and polish

1. Presentation-approved media toggle.
2. Jury/presentation view that excludes proposed and internal processing data.
3. Role-specific navigation and empty states.
4. Error/loading/empty-state audit across all screens.
5. Responsive and accessibility pass.

### Phase 8 — Delivery

1. CI: backend tests + frontend typecheck/build.
2. Deployment configuration and environment checklist.
3. Demo smoke script and recorded three-minute flow.
4. Final security review (token storage, upload limits, CORS, secrets).
5. README/Devpost/submission checklist.

## Demo readiness

The project is demo-ready offline with mock providers:

- FFmpeg is required for the mock video provider.
- No API key or credits are required in mock mode.
- The seed creates the shop case with two witnesses.
- `case-files/` provides a six-witness wedding case for a richer demo.
- The three-minute flow stops before approval because Phase 6 does not exist; it shows proposed
  timeline material as an operator preview.
