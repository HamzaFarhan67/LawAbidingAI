# Requirements Document

## Introduction

Phase 6 (Operator Approval and Versioning) makes the operator the only path into the
approved timeline. Extraction and correlation (Phases 4–5) already stage `Event`,
`Observation`, `EventRelationship`, `Conflict` and `Inference` rows with
`approval_status='proposed'`, owned by a pending `timeline_update`. Phase 6 adds the review
queue, approval and rejection, numbered timeline versions with read-only snapshots, and an
audit read API.

The AI proposes; the operator decides. Approval never merges accounts and never edits an
approved row. Rejection never changes the approved timeline.

### Baseline (existing behaviour, not new work)

- `timeline_updates` has `status`, `summary`, `proposed_changes`, `input_hash`,
  `created_by`, `reviewed_by`, `reviewed_at` and `requires_correlation`.
- Every staged row carries `timeline_update_id` and `approval_status`.
- Strong matches are reversible `related_to` links with `match_class='strong_match'`. The
  timeline and comparison read models merge them for display only.
- Correlation rows record `upstream_update_ids` for other witnesses' pending updates they
  depend on. Superseding an update invalidates and recomputes its dependents.
- Timeline and comparison queries show approved rows to everyone and proposed rows only to
  operators who ask for a preview.
- Audit rows are written; there is no audit read API. `TimelineResponse.version` is always
  null.

### Decisions

1. Approval flips the existing staged rows. It does not rebuild rows from
   `proposed_changes`; the manifest is used only for summaries and diffs.
2. Strong-match links are approved as links. Events and observations stay separate rows.
3. Version numbers are sequential per case and allocated inside the approval transaction.

### Out of scope

Partial (per-item) approval, multi-approver workflows, digital signatures, external
timestamping, physically merging strong-matched events, jury presentation filtering
(Phase 7).

## Glossary

- **Update**: a `timeline_updates` row proposing changes from one testimony.
- **Owned rows**: events, observations, relationships, conflicts and inferences whose
  `timeline_update_id` equals the update's ID.
- **Upstream update**: another update listed in an owned row's `upstream_update_ids`.
- **Version**: a `timeline_versions` row with a snapshot of the approved timeline.
- **Snapshot**: JSON containing only approved graph data and media metadata.

## Requirements

### Requirement 1: Review queue

**User Story:** As an operator, I want to see pending updates with a short summary, so that
I can decide what to review.

#### Acceptance Criteria

1. WHEN an operator requests `GET /api/cases/{case_id}/updates/pending` THE SYSTEM SHALL
   return pending updates for that case, newest first, each with status, one-line summary,
   witness identifier, counts and created time.
2. WHEN an operator requests `GET /api/cases/{case_id}/updates` with an optional `status`
   filter THE SYSTEM SHALL return updates in that status.
3. IF the `status` filter is not a known update status THEN THE SYSTEM SHALL return 422.
4. WHEN an operator requests `GET /api/updates/{update_id}` THE SYSTEM SHALL return the
   update, its counts, blocking upstream update IDs, and its owned rows with source excerpts.
5. THE SYSTEM SHALL return owned rows for approved and rejected updates as well, so that
   past decisions stay inspectable.

### Requirement 2: Approval

**User Story:** As an operator, I want to approve an update in one action, so that its
material enters the approved timeline with a recorded version.

#### Acceptance Criteria

1. WHEN an operator approves a pending update THE SYSTEM SHALL, in one transaction, set
   `approval_status='approved'` on all owned rows, set the update status to `approved`,
   record `reviewed_by` and `reviewed_at`, clear `requires_correlation` and `last_error`,
   create the next version for the case and write audit entries.
2. THE SYSTEM SHALL keep strong-matched events and their observations as separate rows after
   approval.
3. THE SYSTEM SHALL NOT modify any row that was already approved.
4. IF the update is not pending THEN THE SYSTEM SHALL return 409 `invalid_update_status`
   and SHALL NOT create a version.
5. IF `requires_correlation` is true THEN THE SYSTEM SHALL return 409
   `correlation_required`.
6. IF any upstream update is still pending THEN THE SYSTEM SHALL return 409
   `upstream_update_pending` and list the blocking update IDs.
7. WHEN two approval requests race THE SYSTEM SHALL let only one succeed, using a
   conditional `UPDATE ... WHERE status='pending'`; the other SHALL receive 409.
8. WHEN approval succeeds THE SYSTEM SHALL return the update and the new version summary.

### Requirement 3: Rejection

**User Story:** As an operator, I want to reject a proposal with a reason, so that noisy
output never reaches the approved timeline and the decision is recorded.

#### Acceptance Criteria

1. WHEN an operator rejects a pending update with a non-empty reason THE SYSTEM SHALL set
   owned rows to `approval_status='rejected'`, set the update to `rejected`, store the reason
   in `review_reason`, record `reviewed_by` and `reviewed_at` and write an
   `update.rejected` audit entry.
2. IF the reason is missing or blank THEN THE SYSTEM SHALL return 422.
3. THE SYSTEM SHALL NOT create a version on rejection and SHALL NOT change any approved row.
4. THE SYSTEM SHALL keep rejected rows in the database.
5. WHEN an update is rejected THE SYSTEM SHALL invalidate proposed correlation rows of
   other pending updates that depend on it and mark those updates `requires_correlation`,
   then recompute them, using the existing Phase 5 recompute path.
6. IF the update is not pending THEN THE SYSTEM SHALL return 409 `invalid_update_status`.

### Requirement 4: Failure and retry

**User Story:** As an operator, I want a failed approval to leave nothing half-applied, so
that I can retry safely.

#### Acceptance Criteria

1. IF an error occurs during approval THEN THE SYSTEM SHALL roll back every change, leave
   the update `pending`, create no version and approve no rows.
2. WHEN approval fails THE SYSTEM SHALL store a user-facing message in `last_error` and
   return 500 `approval_failed` without raw stack traces.
3. WHEN the operator retries a failed approval THE SYSTEM SHALL apply it normally.

### Requirement 5: Versions and snapshots

**User Story:** As a judge, I want to open an earlier version after a later one exists, so
that I can see what the timeline looked like at that point.

#### Acceptance Criteria

1. THE SYSTEM SHALL store versions with `id`, `case_id`, `version_number` (unique per
   case), `source_update_id`, `approved_by`, `approved_at`, `change_summary`, `snapshot` and
   `created_at`.
2. THE SYSTEM SHALL number versions 1, 2, 3 … per case with no gaps on success.
3. THE snapshot SHALL contain the case, witnesses, events, observations, relationships,
   conflicts, inferences, media metadata and counts, restricted to approved rows, in
   deterministic order.
4. THE snapshot SHALL NOT contain transcript bodies, file bytes or storage paths.
5. WHEN a later version is created THE SYSTEM SHALL leave earlier snapshots unchanged.
6. WHEN a case member requests `GET /api/cases/{case_id}/timeline/versions` THE SYSTEM
   SHALL list versions newest first with number, approver name, timestamp and change
   summary.
7. WHEN a case member requests a version by ID THE SYSTEM SHALL return its snapshot and the
   added items compared with the previous version.
8. IF the version does not belong to the case THEN THE SYSTEM SHALL return 404.
9. WHEN the timeline is requested THE SYSTEM SHALL include the latest version number and
   approval time, or null when no version exists.

### Requirement 6: Audit history

**User Story:** As an auditor, I want to see who proposed, approved or rejected what and
when.

#### Acceptance Criteria

1. THE SYSTEM SHALL write `update.approved`, `update.rejected` and `version.created`
   audit entries with actor, target and timestamp.
2. WHEN an operator requests `GET /api/cases/{case_id}/audit` THE SYSTEM SHALL return the
   case's audit entries newest first, with actor name, action, target and metadata.
3. THE SYSTEM SHALL strip transcript, answer, excerpt and raw-output keys from returned
   metadata.
4. THE SYSTEM SHALL support a `limit` parameter (default 100, maximum 500).

### Requirement 7: Permissions

**User Story:** As the system owner, I want approval enforced on the server, so that hidden
buttons are never the only safeguard.

#### Acceptance Criteria

1. IF a viewer lists updates, reads an update, approves, rejects or reads the audit log
   THEN THE SYSTEM SHALL return 403.
2. IF the user is not a case member THEN THE SYSTEM SHALL return 404.
3. IF the request is unauthenticated THEN THE SYSTEM SHALL return 401.
4. WHEN a viewer requests versions THE SYSTEM SHALL return approved snapshots.

### Requirement 8: Review UI

**User Story:** As an operator, I want a summary first and details on demand, so that I can
approve quickly but still inspect sources.

#### Acceptance Criteria

1. THE review queue page SHALL list pending updates with counts and a one-line summary, and
   show an empty state when there are none.
2. THE update page SHALL show the summary first: new events, observations attached, possible
   matches, conflicts, corroborated events and media.
3. THE update page SHALL hide events, observations, relationships, conflicts, inferences and
   excerpts behind a "Review details" disclosure.
4. THE update page SHALL offer "Approve update" as the primary action and "Reject update"
   as the secondary action, with a required reason.
5. WHEN the API returns 409 THE page SHALL explain the cause in plain language, including
   which updates must be approved first.
6. WHEN approval succeeds THE page SHALL link to the timeline and the new version.
7. THE pages SHALL show loading, empty and error states and SHALL NOT render raw provider
   errors.
8. Viewers SHALL NOT see review navigation, pending updates or approval controls.

### Requirement 9: Version history UI

**User Story:** As a judge, I want to browse versions read-only.

#### Acceptance Criteria

1. THE version list page SHALL show number, approver, time and change summary.
2. THE version page SHALL render the snapshot read-only with neutral wording ("Accounts
   differ", "Corroborated", "Possibly the same event") and no editing controls.
3. THE timeline header SHALL show the current version, and operators SHALL keep the
   proposed preview.
