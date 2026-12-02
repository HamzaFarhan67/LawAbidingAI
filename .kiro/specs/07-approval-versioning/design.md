# Design Document

## Overview

Approval is a status flip over rows that already exist. No new staging schema and no
rebuilding from the manifest. One service, `approval_service`, owns the state machine; a
second, `timeline_version_service`, builds snapshots and diffs so approval code stays small.

```text
pending ──approve──► approved ──► timeline_version N created
   │
   └──reject (reason)──► rejected (rows kept, dependents recomputed)
```

## Data model

### `timeline_updates` (altered)

| Column | Type | Notes |
|---|---|---|
| `review_reason` | Text, nullable | Rejection reason. |
| `last_error` | Text, nullable | Last user-facing approval failure. Cleared on success. |

### `timeline_versions` (new)

| Column | Type | Notes |
|---|---|---|
| `id` | String(36) PK | UUIDv4 |
| `case_id` | FK cases, CASCADE | indexed |
| `version_number` | Integer | `UniqueConstraint(case_id, version_number)` |
| `source_update_id` | FK timeline_updates, SET NULL | nullable |
| `approved_by` | FK users, SET NULL | nullable |
| `approved_at` | DateTime tz | |
| `change_summary` | Text, server default `''` | |
| `snapshot` | JSON | |
| `created_at` | DateTime tz | |

Migration: one Alembic revision on top of the current head. SQLite needs batch mode for the
`timeline_updates` alterations. Both new update columns are nullable, so no backfill.

## Approval algorithm

`approve(db, access, update_id)`:

1. Load the update; 404 if missing or in another case the user can't access (resolved by
   the route through case access). Operator check in the route.
2. Pre-checks, in order:
   - `status != pending` → 409 `invalid_update_status`.
   - `requires_correlation` → 409 `correlation_required`.
   - Collect `upstream_update_ids` from owned relationships, conflicts and inferences,
     excluding the update itself. Any still `pending` → 409 `upstream_update_pending`
     with `blocking_update_ids`.
3. In a `try` block:
   - Conditional `UPDATE timeline_updates SET status='approved', reviewed_by, reviewed_at,
     requires_correlation=false, last_error=NULL WHERE id=:id AND status='pending'`. If
     `rowcount == 0` → rollback and 409 `invalid_update_status`.
   - Bulk `UPDATE <model> SET approval_status='approved' WHERE timeline_update_id=:id AND
     approval_status='proposed'` for each of the five models.
   - `version_number = coalesce(max(version_number), 0) + 1` for the case.
   - Build the snapshot from approved rows (now including the flipped ones) and insert the
     version.
   - Audit: `update.approved`, `version.created`.
   - Commit.
4. On any non-`AppError` exception: rollback, then in a fresh transaction set
   `last_error` on the still-pending update and commit; raise 500 `approval_failed`.

A test hook point: snapshot building is a module-level function
(`timeline_version_service.build_snapshot`), so tests can monkeypatch it to raise and prove
rollback.

The 409 for blocking upstream updates needs extra data. `AppError` gains an optional
`extra: dict` that the handler merges into `detail`, so the frontend reads
`detail.blocking_update_ids`. The existing error shape is unchanged for other callers.

## Rejection algorithm

`reject(db, access, update_id, reason)`:

1. Reason validated by Pydantic (`min_length=1` after strip) → 422 otherwise.
2. Conditional `UPDATE ... SET status='rejected', review_reason, reviewed_by, reviewed_at
   WHERE status='pending'`; 0 rows → 409.
3. Flip owned rows `proposed → rejected`.
4. Find other **pending** updates whose **proposed** correlation rows list this update in
   `upstream_update_ids`; delete those rows and set `requires_correlation=true`. Rejected or
   approved rows are never touched. (Phase 5's `invalidate_dependents` deletes regardless of
   status, which is right for supersede but would destroy rejected audit rows here, so
   rejection uses its own guarded query.)
5. Audit `update.rejected`; commit.
6. After commit, call Phase 5 `recompute_dependents(update_ids)`.

## Snapshot

`build_snapshot(db, case)` returns:

```json
{
  "schema_version": 1,
  "case": {"id": "...", "title": "...", "description": "..."},
  "witnesses": [{"id", "identifier", "display_name"}],
  "events": [{"id", "title", "summary", "actors", "objects", "action", "temporal_data",
              "location_data", "chronology_index", "time_label", "timeline_update_id"}],
  "observations": [{"id", "event_id", "witness_id", "witness_identifier", "testimony_id",
                    "description", "excerpt", "certainty", "source_type", "actors",
                    "objects", "action", "temporal_data", "spatial_data"}],
  "relationships": [{"id", "source_event_id", "target_event_id", "relationship_type",
                     "match_class", "confidence", "explanation"}],
  "conflicts": [{"id", "conflict_type", "description", "status", "related_event_ids",
                 "involved_witness_ids", "excerpts"}],
  "inferences": [{"id", "kind", "label", "description", "related_event_ids",
                  "supporting_observation_ids", "assumptions", "confidence"}],
  "media": [{"id", "testimony_id", "witness_id", "asset_type", "filename", "mime_type",
             "file_size", "presentation_approved", "uploaded_at"}],
  "counts": {"witnesses", "events", "observations", "relationships", "conflicts",
             "inferences", "media", "videos"}
}
```

Ordering: events by `(chronology_index is null, chronology_index, created_at, id)`; other
collections by `(created_at, id)`; witnesses by identifier. Media: audio, reference images
and generated videos for testimonies that have approved observations. No storage keys, no
content URLs (the frontend builds `/api/media/{id}/content` itself and the endpoint still
checks membership), no transcripts.

Diff for version detail: compare ID sets per collection with the previous version's
snapshot and return `added` IDs and `counts_delta`. Nothing is removed by approval, so
`removed` is not needed.

`change_summary`: built from the update's `proposed_changes`, e.g.
"W002: 6 new events, 2 observations attached, 2 possible matches, 2 conflicts,
2 corroborated events."

## Timeline version

`timeline_service.build_timeline` looks up the latest version for the case and fills
`TimelineVersionRead(number, approved_at)`. Applied to both the empty and non-empty return
paths.

## API

| Method | Path | Role | Response |
|---|---|---|---|
| GET | `/cases/{case_id}/updates/pending` | operator | `list[UpdateSummaryRead]` |
| GET | `/cases/{case_id}/updates?status=` | operator | `list[UpdateSummaryRead]` |
| GET | `/updates/{update_id}` | operator | `UpdateDetailRead` |
| POST | `/updates/{update_id}/approve` | operator | `ApprovalResponse` |
| POST | `/updates/{update_id}/reject` | operator | `RejectionResponse` |
| GET | `/cases/{case_id}/timeline/versions` | member | `list[VersionSummaryRead]` |
| GET | `/cases/{case_id}/timeline/versions/{version_id}` | member | `VersionDetailRead` |
| GET | `/cases/{case_id}/audit?limit=` | operator | `list[AuditEntryRead]` |

Update routes resolve the update, then call `require_case_access` on its case (404 for
non-members) and `ensure_case_operator` (403 for viewers).

Schemas (`app/schemas/approval.py`): `UpdateCounts`, `UpdateSummaryRead`,
`UpdateDetailRead` (adds `blocking_update_ids`, `events`, `observations`,
`relationships`, `conflicts`, `inferences`, `media`), `RejectRequest`,
`ApprovalResponse`, `RejectionResponse`, `VersionSummaryRead`, `VersionDetailRead`,
`VersionDiff`, `AuditEntryRead`. Owned-row shapes reuse the timeline read models where they
fit.

Counts: `new_events`, `observations_attached`, `possible_matches`, `conflicts`,
`corroborated`, `videos`, `media` (reference images + audio). Event-related counts come from
`proposed_changes`; media counts are computed from the originating testimony's assets.

## Frontend

- `AppShell`: add "Review" (shown when `session.user.role === "operator"`) and "History"
  nav items inside a case.
- `/cases/[caseId]/review`: queue. Gated on `caseItem.role === "operator"`; viewers see a
  neutral "Review is limited to case operators" note.
- `/cases/[caseId]/review/[updateId]`: summary stat cards → `<details>` "Review details" →
  Approve (primary) / Reject (secondary, opens inline reason textarea). 409 codes map to
  plain messages; `upstream_update_pending` links to the blocking updates. Success shows
  links to timeline and the new version.
- `/cases/[caseId]/versions`: list.
- `/cases/[caseId]/versions/[versionId]`: read-only snapshot render grouped by event, with
  conflicts and corroboration badges, plus the "added in this version" diff.
- Timeline header: version badge from `timeline.version`; link to History.
- `lib/api.ts`: `ApiError` gains an optional `details` record so pages can read
  `blocking_update_ids`.
- Shared approval badges/labels in `lib/format.ts` (`updateStatusMeta`).

## Testing

`backend/tests/test_phase6.py` drives the shop W001/W002 fixtures through
extract → correlate → approve/reject over HTTP and inspects the DB for row statuses and
version counts. Rollback is tested by monkeypatching
`timeline_version_service.build_snapshot` to raise.

## Risks

- **Mutual dependency.** If W001 is correlated after W002 was extracted, each update can
  list the other as upstream and both are blocked. Rejecting one releases the other
  (its links are invalidated and recomputed). Documented as a known limitation.
- **Snapshot size.** Only approved graph rows and media metadata are stored.
