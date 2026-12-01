# Requirements Document

## Introduction

Phase 5 (Multi-Witness Correlation) lets several witnesses contribute to one case timeline
without merging accounts that differ. When a testimony's events have been extracted, the
operator can run correlation. Correlation compares the new events with approved events and
with other witnesses' pending proposed events. It classifies matches, links observations,
records temporal relationships, detects conflicts, classifies corroboration and keeps every
certainty label as the witness gave it. A comparison API and view align two or more
witnesses by event using neutral wording such as "Accounts differ".

All correlation output is proposed material owned by the testimony's pending
`timeline_update`. Nothing becomes part of the approved timeline until the operator approves
it in Phase 6. The system organises what witnesses described; it never decides which
account is correct and never rates witness credibility.

### Baseline (existing behaviour from Phase 4, not new work)

- `POST /testimonies/{id}/extract-events` extracts events per testimony into proposed
  `Event` and `Observation` rows owned by a pending `timeline_update`, with intra-testimony
  `before` relationships (`backend/app/services/event_extraction_service.py`).
- Extraction is idempotent by input hash. Re-extraction with a changed input marks the
  previous pending update `superseded` and replaces its proposed rows.
- The timeline query filters by approval status. Viewers see approved rows only; operators
  may preview proposed rows (`backend/app/services/timeline_service.py`).
- `EventRelationship` and `Conflict` tables, `RelationshipType`, `ConflictType` and
  `ConflictStatus` enums already exist (`backend/app/models/event.py`,
  `backend/app/core/enums.py`).
- `ExtractedEvent` already carries `actors`, `objects`, `action` and `location`, but the
  stored rows do not keep `actors`, `objects` or `action` (Requirement 1 closes this gap).

### Out of scope

- Approval, rejection and versioning UI and endpoints (Phase 6).
- Learned embeddings or vector similarity stores.
- Entity resolution across cases.
- Credibility, honesty or guilt scoring of any kind.
- Automatic resolution of conflicts.

## Glossary

- **Correlation_Service**: The backend service that compares a testimony's new events with
  candidate events and writes proposed correlation output.
- **Correlation_Guardrails**: Deterministic rules applied after the AI or mock decision that
  cap the match class a candidate pair may receive.
- **Conflict_Detector**: The backend component that compares observations on linked events
  and classifies differences between accounts.
- **Comparison_API**: The backend endpoint that returns two or more witnesses' observations
  aligned by event.
- **Comparison_View**: The frontend view that renders Comparison_API output as witness
  columns aligned by event.
- **Event_Store**: The persisted `events`, `observations`, `event_relationships` and
  `conflicts` rows.
- **Source_Testimony**: The testimony whose newly extracted events are being correlated.
- **Owning_Update**: The pending `timeline_update` for the Source_Testimony that owns all
  rows written by the Correlation_Service for that run.
- **Upstream_Update**: Another witness's pending `timeline_update` whose proposed events
  were used as candidates by a correlation run.
- **Candidate_Set**: The events eligible for comparison: events with
  `approval_status='approved'`, plus proposed events owned by other testimonies' pending
  updates. The Candidate_Set excludes the Source_Testimony's own events and events owned by
  rejected or superseded updates.
- **Match_Class**: One of `strong_match`, `possible_match`, `ambiguous_match`, `no_match`.
- **Signals**: Structured comparison features for an event pair: actor overlap, action
  similarity, object overlap, location overlap, temporal compatibility and neighbouring
  event context.
- **Opposite_Verb_Pair**: A pair of actions with opposite direction of movement, at minimum
  enter/exit (get in/get out) and arrive/depart (arrive/leave).
- **Source_Reference**: A record naming the testimony ID, witness ID, observation ID and
  verbatim excerpt that supports a decision.
- **Corroboration**: A classification recorded when two or more independent witnesses
  describe the same event. Corroboration is a classification only and is never presented
  as "verified", "proven" or "true".
- **Operator**: A user whose case membership role is `operator`.
- **Viewer**: A user whose case membership role is read-only (judge, lawyer, jury, viewer).
- **Demo_Case**: The seeded case "Incident A - Shop Forecourt" with scenario `shop-w1`
  (witness W001) and scenario `shop-w2` (witness W002).

## Requirements

### Requirement 1: Persist structured event fields

**User Story:** As an operator, I want each stored observation to keep the actors, objects,
action and location the witness described, so that correlation compares structured
details instead of free text alone.

#### Acceptance Criteria

1. WHEN event extraction stores an observation, THE Event_Store SHALL persist the
   extracted `actors`, `objects`, `action` and `location` values on that observation.
2. WHEN event extraction stores an event, THE Event_Store SHALL persist the extracted
   `actors`, `objects`, `action` and `location` values of the originating observation on
   that event.
3. WHEN a stored observation is read back, THE Event_Store SHALL return `actors`, `objects`,
   `action` and `location` values equal to the values in the validated `ExtractedEvent`.
4. IF an existing observation row predates this requirement, THEN THE Event_Store SHALL
   return empty `actors` and `objects` lists and a null `action` for that row.
5. WHEN the Correlation_Service builds Signals, THE Correlation_Service SHALL read actors,
   objects, action and location from the persisted structured fields.

### Requirement 2: Correlation trigger and scope

**User Story:** As an operator, I want to run correlation for one testimony against the
rest of the case, so that a new witness's events are related to what is already known.

#### Acceptance Criteria

1. WHEN an Operator requests correlation for a testimony that has a pending Owning_Update,
   THE Correlation_Service SHALL enqueue a correlation job and respond with HTTP 202 and the
   job record.
2. IF a Viewer requests correlation, THEN THE Correlation_Service SHALL respond with HTTP 403
   and enqueue no job.
3. IF an unauthenticated client requests correlation, THEN THE Correlation_Service SHALL
   respond with HTTP 401.
4. IF the testimony has no pending Owning_Update, THEN THE Correlation_Service SHALL respond
   with HTTP 422 and the error code `events_required`.
5. WHILE a correlation job for the same testimony is queued or running, THE
   Correlation_Service SHALL return the existing job instead of enqueuing a second job.
6. WHEN a correlation job runs, THE Correlation_Service SHALL compare each Source_Testimony
   event only with events in the Candidate_Set.
7. WHEN the Candidate_Set is empty, THE Correlation_Service SHALL classify every
   Source_Testimony event as `no_match` and write no cross-witness relationships or
   conflicts.

### Requirement 3: Multi-signal event matching

**User Story:** As an operator, I want each new event classified against existing events
using several signals, so that events are linked on substance rather than similar wording.

#### Acceptance Criteria

1. WHEN the Correlation_Service compares a Source_Testimony event with a Candidate_Set
   event, THE Correlation_Service SHALL compute all six Signals for that pair.
2. WHEN the Correlation_Service classifies a pair, THE Correlation_Service SHALL assign
   exactly one Match_Class to that pair.
3. WHEN the Correlation_Service assigns a Match_Class other than `no_match`, THE
   Correlation_Service SHALL record a non-empty explanation and at least one Source_Reference
   from each of the two testimonies.
4. WHEN a Source_Testimony event has a `strong_match` with more than one Candidate_Set event,
   THE Correlation_Service SHALL keep the highest-ranked candidate as `strong_match` and
   downgrade the remaining candidates to `possible_match`.
5. WHEN two events share action wording but differ in actors, objects and location, THE
   Correlation_Service SHALL classify the pair as `no_match` or `ambiguous_match`.
6. WHEN two events describe the same occurrence in different words with overlapping actors,
   objects or location and compatible timing, THE Correlation_Service SHALL classify the
   pair as `strong_match`.

### Requirement 4: Deterministic guardrails

**User Story:** As an operator, I want fixed rules to stop over-linking, so that the AI
cannot merge events that are plainly different.

#### Acceptance Criteria

1. WHEN the actions of a pair form an Opposite_Verb_Pair, THE Correlation_Guardrails SHALL
   cap the Match_Class at `possible_match`.
2. WHEN a pair has zero actor overlap and zero object overlap, THE Correlation_Guardrails
   SHALL cap the Match_Class at `ambiguous_match`.
3. WHEN the Correlation_Guardrails lower a Match_Class, THE Correlation_Service SHALL append
   the name of the applied guardrail to the pair's explanation.
4. THE Correlation_Guardrails SHALL apply to both AI provider decisions and mock fixture
   decisions.

### Requirement 5: Observation linking

**User Story:** As an operator, I want matched observations attached to the same event
while uncertain matches stay separate, so that no account is merged without good reason.

#### Acceptance Criteria

1. WHEN a pair is classified `strong_match`, THE Correlation_Service SHALL propose attaching
   the Source_Testimony observation to the matched Candidate_Set event as a separate
   observation row that keeps its own witness, testimony, excerpt and certainty.
2. WHEN a pair is classified `possible_match` or `ambiguous_match`, THE Correlation_Service
   SHALL keep the Source_Testimony observation on its own event and propose a
   `possibly_same_event` relationship between the two events.
3. WHEN a pair is classified `no_match`, THE Correlation_Service SHALL keep the
   Source_Testimony event as a separate proposed event.
4. WHEN a pair is classified `possible_match`, `ambiguous_match` or `no_match`, THE
   Correlation_Service SHALL leave both events with distinct event IDs.
5. WHEN the Source_Testimony describes a person entering a car and a Candidate_Set event
   describes a person exiting a car, THE Correlation_Service SHALL keep two observations on
   two events linked by a `possibly_same_event` relationship.

### Requirement 6: Temporal relationships

**User Story:** As a judge, I want the order between events from different witnesses
recorded with its basis, so that the combined timeline shows how accounts relate in time.

#### Acceptance Criteria

1. THE Correlation_Service SHALL express every proposed relationship as one of `before`,
   `after`, `during`, `overlaps`, `possibly_same_event`, `related_to` or `conflicts_with`.
2. WHEN the Correlation_Service proposes a `before`, `after`, `during` or `overlaps`
   relationship, THE Correlation_Service SHALL base the relationship on the temporal data or
   described order of the observations and record that basis in the explanation.
3. WHEN neither observation provides temporal data or described order relating the two
   events, THE Correlation_Service SHALL omit temporal relationships between them.
4. THE Correlation_Service SHALL label every cross-witness relationship with confidence
   `inferred`, `uncertain` or `unknown`.
5. WHEN the Correlation_Service proposes a relationship, THE Correlation_Service SHALL store
   a non-empty explanation and the Source_References of both observations.

### Requirement 7: Conflict detection

**User Story:** As a lawyer, I want differences between accounts recorded with both
excerpts, so that I can read each witness's own words without the system choosing one.

#### Acceptance Criteria

1. WHEN two observations from different witnesses sit on the same event or on events linked
   by a proposed relationship, THE Conflict_Detector SHALL compare the two observations.
2. WHEN the Conflict_Detector finds a difference, THE Conflict_Detector SHALL classify the
   difference as exactly one of `action_conflict`, `identity_conflict`,
   `appearance_conflict`, `object_conflict`, `location_conflict`, `direction_conflict`,
   `timeline_conflict`, `spatial_conflict`, `sequence_conflict`, `description_conflict` or
   `observation_gap`.
3. WHEN the Conflict_Detector records a conflict, THE Conflict_Detector SHALL store the
   related event IDs, the involved observation IDs, the involved witness IDs, both verbatim
   excerpts, a neutral description and the status `detected`.
4. WHEN the Conflict_Detector records a conflict, THE Conflict_Detector SHALL also propose a
   `conflicts_with` relationship between the related events.
5. THE Conflict_Detector SHALL distinguish directly incompatible descriptions, different
   vantage points, missing detail and different levels of detail in the conflict
   description.
6. THE Conflict_Detector SHALL word every conflict description without stating that either
   account is correct, incorrect, proven or false.
7. WHEN a conflict is recorded, THE Event_Store SHALL keep both involved observations
   unchanged.

### Requirement 8: Corroboration classification

**User Story:** As a judge, I want to see where independent witnesses describe the same
event, so that agreement is visible while each account stays separate.

#### Acceptance Criteria

1. WHEN an event has observations from two or more distinct witnesses linked by
   `strong_match`, THE Correlation_Service SHALL propose a Corroboration classification for
   that event that lists the supporting observation IDs and witness IDs.
2. THE Correlation_Service SHALL label Corroboration with the text "Corroborated" and the
   source type `ai_interpretation`.
3. WHEN an event has a Corroboration classification, THE Event_Store SHALL keep every
   supporting observation and excerpt retrievable individually.
4. WHEN an event has a Corroboration classification and a recorded conflict, THE
   Correlation_Service SHALL keep both the classification and the conflict.

### Requirement 9: Uncertainty handling

**User Story:** As a judge, I want each witness's certainty preserved exactly, so that
agreement between witnesses does not overstate what any one of them said.

#### Acceptance Criteria

1. WHEN correlation completes, THE Event_Store SHALL keep the certainty value of every
   observation equal to the value stored at extraction.
2. IF a correlation decision would change an observation's certainty from `inferred`,
   `uncertain` or `unknown` to `explicit`, THEN THE Correlation_Service SHALL reject that
   decision and keep the stored certainty.
3. WHEN an attribute is `unknown` in every observation of an event, THE Correlation_Service
   SHALL keep the attribute `unknown`.
4. WHEN the Correlation_Service produces an inference, THE Correlation_Service SHALL store a
   description, the supporting observation IDs, the assumptions, a confidence value and the
   label "AI inference".

### Requirement 10: AI output validation and failure

**User Story:** As an operator, I want malformed AI output rejected cleanly, so that the
timeline never holds half-written correlation data.

#### Acceptance Criteria

1. WHEN the LLM provider returns correlation or conflict output, THE Correlation_Service
   SHALL validate the output against its Pydantic contract before writing any row.
2. IF the output fails validation, THEN THE Correlation_Service SHALL retry the provider
   call once with the validation error appended.
3. IF the retried output fails validation, THEN THE Correlation_Service SHALL mark the job
   `failed` with a user-facing error message, store the raw output in the job record for
   audit, and write no correlation rows.
4. IF a correlation job fails at any step, THEN THE Correlation_Service SHALL leave the
   Event_Store unchanged from its state before the job started.
5. WHEN a correlation job fails, THE Correlation_Service SHALL allow the Operator to retry
   the job up to the configured attempt limit.
6. THE Correlation_Service SHALL make no network calls while `PROVIDER_MODE=mock`.

### Requirement 11: Idempotency and invalidation

**User Story:** As an operator, I want repeat runs to give the same result and stale links
to be replaced, so that the proposal always reflects current inputs.

#### Acceptance Criteria

1. WHEN correlation runs again for the same Source_Testimony with an unchanged Candidate_Set
   and unchanged extracted events, THE Correlation_Service SHALL produce the same set of
   relationships, observation links, conflicts and Corroboration classifications without
   duplicate rows.
2. WHEN correlation runs again with a changed Candidate_Set, THE Correlation_Service SHALL
   replace the previous correlation rows of the Owning_Update with the new result.
3. WHEN a correlation run uses events from an Upstream_Update, THE Correlation_Service SHALL
   record the Upstream_Update ID on each row that references those events.
4. WHEN an Upstream_Update becomes `superseded` or `rejected`, THE Correlation_Service SHALL
   invalidate every dependent correlation row that references that Upstream_Update and mark
   the dependent Owning_Update as requiring correlation.
5. WHEN an Owning_Update is marked as requiring correlation, THE Correlation_Service SHALL
   recompute correlation for that Owning_Update against the current Candidate_Set.
6. WHEN dependent correlation rows are invalidated, THE Event_Store SHALL keep the
   Source_Testimony's own extracted events and observations.

### Requirement 12: Approved timeline protection and visibility

**User Story:** As a judge, I want the approved timeline unchanged by correlation, so that
only operator-approved material appears as approved.

#### Acceptance Criteria

1. THE Correlation_Service SHALL write every relationship, observation link, conflict,
   Corroboration classification and inference with `approval_status='proposed'` and the
   Owning_Update ID.
2. WHEN correlation completes, THE Event_Store SHALL keep every approved event, observation,
   relationship and conflict identical to its state before correlation.
3. WHEN a Viewer requests the timeline or comparison, THE Event_Store SHALL return approved
   rows only.
4. WHEN correlation completes, THE Correlation_Service SHALL update the Owning_Update
   summary with counts of new events, observations attached to existing events, possible
   matches, conflicts and corroborated events.
5. WHEN correlation completes or fails, THE Correlation_Service SHALL write an audit entry
   containing the actor, testimony ID, Owning_Update ID and counts, with no transcript text.

### Requirement 13: Witness comparison API

**User Story:** As a lawyer, I want two or more witnesses' accounts aligned by event, so
that I can see where they agree, differ or are silent.

#### Acceptance Criteria

1. WHEN an authorised user requests a comparison for two or more witnesses of a case, THE
   Comparison_API SHALL return one row per event and one column per requested witness.
2. WHEN a requested witness has no observation for an event, THE Comparison_API SHALL
   return the cell state `not_observed` for that witness and event.
3. WHEN an event row has a recorded conflict, THE Comparison_API SHALL include the conflict
   type, the neutral description and the excerpt of each involved witness.
4. WHEN two events are linked by `possibly_same_event`, THE Comparison_API SHALL return the
   two events as adjacent rows marked as a possible match.
5. IF fewer than two witnesses are requested, THEN THE Comparison_API SHALL respond with
   HTTP 422.
6. IF a requested witness does not belong to the case, THEN THE Comparison_API SHALL
   respond with HTTP 404.
7. WHERE an Operator requests proposed material, THE Comparison_API SHALL include proposed
   rows and mark each proposed row as proposed.

### Requirement 14: Witness comparison view

**User Story:** As a lawyer, I want a comparison screen with neutral wording, so that I can
read differing accounts without the interface picking a winner.

#### Acceptance Criteria

1. WHEN a user opens the Comparison_View, THE Comparison_View SHALL render one column per
   selected witness with observations aligned by event row.
2. WHEN a cell has no observation, THE Comparison_View SHALL display "Not observed by this
   witness".
3. WHEN a row has a conflict, THE Comparison_View SHALL display the text badge "Accounts
   differ" together with each witness's excerpt.
4. WHEN a row has a Corroboration classification, THE Comparison_View SHALL display the
   text badge "Corroborated".
5. WHEN a row is a possible match, THE Comparison_View SHALL display the text badge
   "Possibly the same event".
6. WHEN a row comes from an inference, THE Comparison_View SHALL display the label "AI
   inference — review".
7. THE Comparison_View SHALL pair every badge colour with text.
8. WHEN comparison data is loading, empty or failed, THE Comparison_View SHALL display a
   loading skeleton, an empty state with a next step, or an inline error message
   respectively.

### Requirement 15: Deterministic demo scenario

**User Story:** As a presenter, I want the two-witness demo to produce the same correlation
every time without network calls, so that the demo is reliable.

#### Acceptance Criteria

1. WHILE `PROVIDER_MODE=mock`, THE Correlation_Service SHALL read correlation and conflict
   decisions for the Demo_Case from fixture files under
   `backend/app/providers/mock/fixtures/shop-w1` and `shop-w2`.
2. WHEN W002 is correlated against W001's events in the Demo_Case, THE Correlation_Service
   SHALL classify W002's car arrival and W001's car approach as `strong_match` and propose a
   Corroboration classification for that event.
3. WHEN W002 is correlated against W001's events in the Demo_Case, THE Correlation_Service
   SHALL classify W002's shouting event and W001's argument event as `strong_match` and
   propose a Corroboration classification for that event.
4. WHEN W002 is correlated against W001's events in the Demo_Case, THE Conflict_Detector
   SHALL record one `action_conflict` between W001's hit ("the first man hit him") and
   W002's push ("I saw one of them push the other") that includes both excerpts and both
   witness IDs.
5. WHEN W002 is correlated against W001's events in the Demo_Case, THE Conflict_Detector
   SHALL record one `direction_conflict` between W001's departure to the north and W002's
   departure to the east that includes both excerpts and both witness IDs.
6. WHEN the Demo_Case correlation runs with W001's events approved or pending, THE
   Correlation_Service SHALL produce the same classifications, conflicts and Corroboration
   results.
7. WHEN the enter-car versus exit-car fixture is correlated, THE Correlation_Service SHALL
   produce two observations on two events linked by `possibly_same_event`.

## Open Questions

1. **Punch vs push linking.** Requirement 15.4 asks for an `action_conflict`, but the match
   class for that pair is not fixed. Option A: classify it `possible_match`, so the two
   accounts stay on separate events linked by `possibly_same_event` and `conflicts_with`.
   Option B: classify it `strong_match` and attach both observations to one event that
   carries the conflict. Option A fits "never merge conflicting accounts" more closely.
   The same choice applies to the north vs east departure.
2. **Enter/exit fixture.** The `shop-w1` and `shop-w2` fixtures contain no enter-car event,
   so Requirement 15.7 needs either a dedicated test fixture or a W002 change (for example,
   "got back into the car"). Adding it to W002 would change the demo narrative.
3. **Where corroboration is stored.** No column exists for it today. Options are a
   `related_to` relationship carrying a corroboration flag, an inference row, or a new
   field on the event. This is a design decision for the next phase.
4. **Approval order across dependent updates.** A W002 link can point at W001's pending
   event. Requirement 11.3 records that dependency. Phase 6 still has to decide whether
   approving W002 before W001 is blocked or approves the dependency as well.
5. **Supersede deletion today.** Phase 4 deletes proposed rows when an update is superseded.
   Cascades would then remove W002 observations attached to W001's deleted event.
   Requirement 11.6 forbids that loss, so the design must re-home or invalidate those rows
   before deleting anything.
