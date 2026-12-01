# Design Document — Phase 5 Multi-Witness Correlation

## Decisions

1. **Candidate set:** approved events + proposed events from other testimonies with a
   `pending` timeline update. Exclude the source testimony, `rejected`, and `superseded`
   updates.
2. **Proposed only:** correlation never mutates approved rows and never deletes source events or
   observations. All output is `approval_status='proposed'` owned by the source testimony's
   pending update.
3. **Strong matches are reversible links.** A strong match writes a `related_to` relationship
   with `match_class='strong_match'`. The timeline/comparison read models merge strongly linked
   events for display. Phase 6 will decide whether approval persists a merge.
4. **Possible/ambiguous matches stay separate.** They write `possibly_same_event` relationships.
5. **Punch vs push is `possible_match`.** Separate events, `possibly_same_event` plus
   `conflicts_with`. This follows “never merge conflicting accounts”.
6. **Demo case:** shop forecourt (`shop-w1` / `shop-w2`).
7. **Corroboration storage:** a new `inferences` table with `kind='corroboration'`,
   `label='Corroborated'`, `source_type` implied `ai_interpretation`, supporting observation IDs
   and witness IDs. General AI inferences use `kind='inference'`, label `AI inference`.
8. **Supersede safety:** correlation rows store `upstream_update_ids`. When an upstream update is
   superseded/rejected, dependent correlation rows are deleted and the owning update is marked
   `requires_correlation=true`. Source events/observations remain.

## Data model changes

### Events and observations

Add to both `events` and `observations`:

- `actors` JSON list, default `[]`
- `objects` JSON list, default `[]`
- `action` varchar(500), nullable

Extraction maps `ExtractedEvent.actors`, `.objects`, `.action`, `.location` into both rows.

### Event relationships

Add:

- `match_class` varchar(32), nullable (`strong_match`, `possible_match`, `ambiguous_match`,
  `no_match`; `no_match` is not persisted)
- `upstream_update_ids` JSON list, default `[]`

### Conflicts

Add:

- `involved_witness_ids` JSON list
- `excerpts` JSON list of `{observation_id, witness_id, excerpt}`
- `upstream_update_ids` JSON list

### Inferences (new table)

`id, case_id, timeline_update_id, kind, label, related_event_ids JSON, description,
supporting_observation_ids JSON, assumptions JSON, confidence, status, approval_status,
upstream_update_ids JSON, created_at`.

### Timeline updates

Add `requires_correlation` boolean, default false.

## Correlation service flow

1. Validate operator + pending owning update + extracted events.
2. Enqueue `correlate_events` job (dedupe active job).
3. Worker loads source events and candidate set.
4. Clear only this update's previous correlation rows (relationships, conflicts, inferences with
   `timeline_update_id=owning_update`), keeping events/observations.
5. For each source event:
   - compute six signals against every candidate,
   - ask the provider for a decision (mock fixtures / OpenRouter),
   - fall back to deterministic classification when the provider is silent,
   - apply guardrails,
   - keep the best strong match, downgrade extra strong matches to possible,
   - write a relationship.
6. Detect conflicts on matched/possible observation pairs; write `Conflict` +
   `conflicts_with`.
7. Write corroboration inferences for strong-matched event groups with two distinct witnesses.
8. Update the owning update summary/counts, clear `requires_correlation`, write audit.
9. On any failure, roll back and let the worker mark the job failed. No partial rows.

## Signals

- **actor_overlap** — normalized token Jaccard over actors.
- **object_overlap** — normalized token Jaccard over objects.
- **action_similarity** — verb-group overlap plus token overlap. Groups: verbal (argue, shout,
  yell), physical contact (hit, strike, punch, push, shove), arrival (arrive, pull up),
  departure (leave, depart, run, walk), enter, exit.
- **location_overlap** — token Jaccard over location.
- **temporal_compatibility** — `compatible`, `described_order`, `conflicting`, or `unknown`.
- **context_overlap** — overlap between neighbouring event titles around each event.

## Guardrails

- Opposite verb pair (enter/exit, arrive/leave, get in/get out) caps at `possible_match`.
- Zero actor overlap **and** zero object overlap caps at `ambiguous_match`.
- Guardrail names are appended to the explanation.
- A strong match must have at least one actor/object/location/action overlap and compatible
  timing.

## Match classes

| Class | Relationship | Effect |
|---|---|---|
| `strong_match` | `related_to`, `match_class=strong_match` | Read models merge the events; Phase 6 may approve merge |
| `possible_match` | `possibly_same_event` | Separate events, flagged |
| `ambiguous_match` | `possibly_same_event` | Separate events, flagged |
| `no_match` | none | Separate event |

## Conflict detection

Deterministic rules for the demo plus a validated provider report:

- `action_conflict` — physical-contact verb families differ (hit vs push).
- `direction_conflict` — explicit cardinal directions differ (north vs east).
- `timeline_conflict` — both have exact/approximate times that disagree.
- `description_conflict` — same event, materially different action text with no stronger class.
- `observation_gap` — one side has no observation for a merged strong event.

Every conflict stores both excerpts, witness IDs, event IDs, observation IDs, a neutral
description, `status='detected'`, proposed approval status, owning update and upstream IDs.
No credibility language.

## API

### `POST /api/testimonies/{testimony_id}/correlate`

- operator only
- 202 `JobRead`
- 422 `events_required` when no pending update/events
- active job returns existing job
- retry respects max attempts

### `GET /api/cases/{case_id}/comparisons?witness_ids=a,b&include_proposed=true`

- two or more distinct case witnesses; fewer → 422; outsider → 404
- viewer always approved only
- rows aligned by canonical event
- cells `observed` or `not_observed`
- conflicts with excerpts
- possible-match flag and adjacency
- corroboration/inference labels
- proposed flag per row

### Timeline additions

- `TimelineGroupRead` gains `corroborated`, `inferences`, and relationship `match_class`.
- Strong links merge source events into the target group for display.
- Conflicts expose involved witnesses/excerpts.

## Frontend

- `Correlate events` action on the testimony workspace (operator only), polling events/timeline.
- Comparison page at `/cases/[caseId]/comparison` with witness picker, aligned columns,
  `Not observed by this witness`, `Accounts differ`, `Corroborated`, `Possibly the same event`,
  `AI inference — review`.
- Timeline header link to comparison.
- Heritage tokens only.

## Fixtures

Add `correlation.json` to `shop-w1` and `shop-w2` mapping source sequence → candidate sequence
to match class/explanation. Add `conflicts.json` for the punch/push and north/east conflicts.
No network calls in mock mode.

## Out of scope

- Approval/rejection/version application (Phase 6)
- Vector embeddings
- Cross-case entity resolution
- Credibility scoring
