# 07 — Operator Approval and Versioning

## Context

AI proposes, the operator disposes. Nothing enters the approved timeline without an explicit,
attributable decision.

## Requirements

- R1. After a testimony is processed, the system builds a `timeline_update` with
  `status=pending`, a human summary and a machine-readable manifest of changes.
- R2. Manifest may contain: new events, added observations, new relationships, conflicts,
  inferences, video references, media references, and patches to existing events.
- R3. Review UI shows the summary first (counts + one-line description), with details behind
  "Review details".
- R4. Primary action **Approve update**; secondary **Reject** (reason required).
- R5. Approval applies all changes in one transaction, creates a `timeline_version`, writes
  audit entries, and is guarded against duplicate approval.
- R6. Rejection changes nothing in the approved timeline; the update and its rows remain
  recorded as rejected.
- R7. Version rows store `version_number`, approver, timestamp, change summary and a full
  snapshot of the approved timeline for later inspection.
- R8. Version history lists versions with summaries and supports opening a historical
  snapshot read-only.
- R9. Failed applications roll back entirely and leave the update retryable.
- R10. Proposed/rejected rows are excluded from all approved-timeline queries.
- R11. Operator identity and timestamp are stored on update and version.
- R12. Original testimony is never deleted or mutated by any approval path.

## User stories

- As an operator I see "2 new events, 3 observations added, 1 conflict, 1 video, 2 photos"
  and can approve in one click.
- As an operator I can open the details before deciding.
- As an operator I can reject a noisy proposal and say why.
- As a judge I can open V1 after V2 exists and see what the timeline looked like.
- As an auditor I can see who approved what and when.

## Acceptance criteria

- Processing W001 creates a pending update; approved timeline is still empty before approval.
- Approving creates version 1 and the events appear; the update status becomes `approved`.
- Second approve returns `409`; no second version is created.
- Processing W002 creates a new pending update with counts matching the fixture.
- Approving creates version 2; version 1 snapshot still returns its original event set.
- Rejecting with a reason leaves version count unchanged and sets update `rejected`.
- A simulated failure mid-apply rolls back: no partial events, update remains `pending` with
  an error note and can be retried.
- Audit contains `update.proposed`, `update.approved|rejected`, `version.created` with actor
  and timestamp.
- Viewer cannot call approve/reject (403) and cannot see pending updates.
- Rejected rows never appear in `GET /timeline`.

## Technical design

- `models/timeline_update.py`, `models/timeline_version.py`, `models/audit.py`.
- `services/update_builder.py` — assembles manifest from extraction/correlation results:
  ```json
  {
    "summary": "...",
    "new_events": [{"temp_id": "...", "title": "...", "observations": [...]}],
    "observations": [{"event_id": "...", "witness_id": "...", "description": "..."}],
    "relationships": [...], "conflicts": [...], "inferences": [...],
    "media": [{"asset_id": "...", "event_temp_id": "..."}],
    "videos": [{"asset_id": "...", "testimony_id": "..."}],
    "event_patches": [{"event_id": "...", "changes": {...}}]
  }
  ```
  `temp_id` maps to real event IDs created at approval.
- `services/approval_service.py`:
  1. `UPDATE timeline_updates SET status='approved' WHERE id=? AND status='pending'` — if 0
     rows, 409.
  2. Create events/observations/relationships/conflicts from manifest.
  3. Apply `event_patches`, bump `updated_at`.
  4. Flip staged `approval_status` to approved.
  5. Recompute `chronology_index`.
  6. Insert `timeline_version` with snapshot JSON.
  7. Insert audit rows.
  All inside one transaction.
- `services/timeline_service.snapshot(case_id)` builds the deterministic snapshot payload.
- Endpoints per `docs/PROJECT_SPEC.md` §15 plus `GET /api/cases/{id}/updates`.
- Frontend: `app/(app)/cases/[caseId]/review/page.tsx` (queue),
  `.../review/[updateId]/page.tsx` (summary + details + actions),
  `components/approvals/ApprovalSummary.tsx`, `DiffList.tsx`;
  `.../versions/page.tsx`.

## Tasks

1. Update + version models and migrations.
2. Update builder from pipeline output.
3. Approval/rejection service with transaction + guard.
4. Snapshot + diff computation.
5. Review queue and approval screens.
6. Version history screen with read-only snapshot rendering.
7. Audit integration.
8. Tests: duplicate approval, rollback, rejection immutability, version isolation, permissions.

## Out of scope

Partial approval (per-item toggles) — stretch only if time allows; multi-approver workflows;
digital signatures; external timestamping.

## Risks

- Snapshot size. Mitigation: snapshot only approved graph rows and asset references, not file
  bytes or full transcripts.
- Diff complexity. Mitigation: store the manifest used at approval as the canonical change
  summary; compute a display diff from before/after snapshots.
