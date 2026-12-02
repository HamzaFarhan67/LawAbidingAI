# Implementation Tasks — Phase 6

- [x] 1. Models and migration
  - [x] 1.1 Add `review_reason` and `last_error` to `TimelineUpdate`.
  - [x] 1.2 Add `TimelineVersion` model with unique `(case_id, version_number)`; register in
        `app/models/__init__.py`.
  - [x] 1.3 Generate and review the Alembic migration (batch mode for SQLite, server
        defaults for non-null additions).
  - _Requirements: 3.1, 4.2, 5.1_

- [x] 2. Error detail extras
  - [x] 2.1 Let `AppError` carry extra detail fields (for `blocking_update_ids`).
  - _Requirements: 2.6_

- [x] 3. Snapshot and version service
  - [x] 3.1 `timeline_version_service.build_snapshot` with deterministic ordering and no
        transcripts, bytes or storage keys.
  - [x] 3.2 `list_versions`, `get_version`, `latest_version`, diff against previous version.
  - [x] 3.3 Fill `TimelineResponse.version` in `build_timeline`.
  - _Requirements: 5.1–5.9_

- [x] 4. Approval service
  - [x] 4.1 `list_pending`, `list_updates`, `get_update`, update detail with owned rows,
        counts and blocking upstream IDs.
  - [x] 4.2 `approve`: pre-checks, conditional status update, row flips, version, audit,
        rollback with `last_error`.
  - [x] 4.3 `reject`: reason, conditional update, row flips, guarded dependent
        invalidation, audit, recompute after commit.
  - _Requirements: 1, 2, 3, 4_

- [x] 5. Schemas and routes
  - [x] 5.1 `app/schemas/approval.py`.
  - [x] 5.2 `app/api/routes/approvals.py`, `versions.py`, `audit.py`; register in `main.py`.
  - [x] 5.3 Audit read with metadata scrubbing and `limit`.
  - _Requirements: 1, 5.6–5.8, 6, 7_

- [x] 6. Backend tests (`backend/tests/test_phase6.py`)
  - [x] 6.1 Pending excluded from approved timeline; approve W001 → V1; viewer sees events.
  - [x] 6.2 Duplicate approve → 409, no second version.
  - [x] 6.3 Approve W002 → V2; V1 snapshot unchanged.
  - [x] 6.4 Reject with reason; reject without reason → 422.
  - [x] 6.5 Viewer 403 on list/detail/approve/reject/audit.
  - [x] 6.6 W002 before W001 → 409 `upstream_update_pending`; `requires_correlation` → 409.
  - [x] 6.7 Simulated mid-approval failure rolls back and is retryable.
  - [x] 6.8 Audit entries; strong-match approval keeps events separate and timeline merges.
  - _Requirements: all backend_

- [x] 7. Frontend
  - [x] 7.1 Types, `ApiError.details`, `updateStatusMeta`.
  - [x] 7.2 AppShell Review and History nav items.
  - [x] 7.3 Review queue page.
  - [x] 7.4 Update review page with summary, details, approve/reject and 409 handling.
  - [x] 7.5 Version list and read-only snapshot pages.
  - [x] 7.6 Timeline header version badge and History link.
  - _Requirements: 8, 9_

- [x] 8. Quality gates and docs
  - [x] 8.1 `uv run pytest`, `uv run ruff check app tests`, `npm run typecheck`,
        `npm run lint`, `npm run build`.
  - [x] 8.2 Update `docs/API.md`, `docs/DATA_MODEL.md`, `docs/STATUS.md`,
        `docs/ONBOARDING.md`, `README.md`, `AGENTS.md` screen map, `.kiro/specs/README.md`.
