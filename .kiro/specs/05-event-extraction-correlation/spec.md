# 05 — Event Extraction and Correlation

## Context

This is the engine that turns accounts into timeline material. It must link related
observations without merging incompatible ones.

## Requirements

- R1. Extract discrete events from a testimony, each with actors, objects, action, location,
  temporal data, spatial data, excerpt, certainty and witness source.
- R2. Every event retains `testimony_id` and `witness_id`; nothing is orphaned.
- R3. Extraction creates rows with `approval_status='proposed'` and links them to the owning
  `timeline_update`.
- R4. Correlation classifies each new event against approved events:
  `strong_match | possible_match | ambiguous_match | no_match`.
- R5. Use multiple signals: actor overlap, action similarity, object overlap, location,
  temporal overlap, surrounding context. Text similarity alone is insufficient.
- R6. Only `strong_match` may attach an observation to an existing event.
  `possible_match` / `ambiguous_match` create `possibly_same_event` relationships and remain
  separate observations.
- R7. Relationship types supported: `before`, `after`, `during`, `overlaps`,
  `possibly_same_event`, `related_to`, `conflicts_with`.
- R8. Correlation never changes approved events; it only proposes.
- R9. Conflict detection compares observations on related events and classifies per the
  spec's 11 types, keeping both excerpts.
- R10. Corroboration is recorded as a classification, never as proof.

## User stories

- As an operator I can see which of W002's events appear to be the same as W001's.
- As an operator I can see when two accounts might be the same event but are not merged.
- As a lawyer I can read both descriptions and the reason they were linked.
- As an operator I can see a conflict with both source excerpts.

## Acceptance criteria

- Extraction yields ≥4 events for W001's fixture, each with excerpt and certainty.
- Same event described in different words → `strong_match` with a non-empty explanation.
- Different events with similar words → `no_match`.
- Entering a car vs exiting a car → **not merged**, `possibly_same_event`, two observations.
- Punch vs push → one `action_conflict` row with both excerpts and both witnesses.
- Corroborated event (car approach, argument) appears with ≥2 observations and a
  "Corroborated" classification that is not labelled "verified".
- Proposed events do not appear in the approved timeline query.
- Re-running extraction for the same testimony input hash does not duplicate events.
- Correlating a testimony against an empty timeline returns all `no_match`.

## Technical design

- `schemas/events.py`: `ExtractedEvent`, `CorrelationCandidate`, `CorrelationDecision`,
  `ConflictRecord`.
- `services/event_extraction_service.py` — LLM/mock extraction, validation, staging.
- `services/correlation_features.py` — deterministic feature builder:
  - actor token overlap (normalised, pronoun-aware),
  - action lemma overlap,
  - object overlap,
  - location overlap,
  - temporal compatibility (exact/approx/range/unknown),
  - neighbour context summary.
- `services/event_correlation_service.py` — builds candidates, asks LLM/mock for a decision,
  then applies deterministic guardrails:
  - opposite direction/action verbs (`enter`/`exit`, `arrive`/`depart`) force ≤ possible,
  - zero actor and zero object overlap forces ≤ ambiguous,
  - only allowed class may merge.
- `services/conflict_detection_service.py` — pairwise comparison of observations on linked
  events; deterministic pre-checks for action/direction/identity differences, LLM for nuance.
- Mock fixtures provide pre-computed decisions for demo scenarios so the demo is deterministic.

## Tasks

1. Event/observation models already in 01; add relationship and conflict tables if not yet.
2. Extraction schemas + prompt + mock fixtures.
3. Feature builder with unit tests (table-driven).
4. Correlation service + guardrails + mock decisions.
5. Conflict detection service + mock fixture.
6. Proposal assembly hook (consumed by spec 07).
7. Tests: merge safety, different wording, similar words/different events, duplicate guard.

## Out of scope

Learned embeddings store, entity resolution across cases, automatic timeline rewriting,
credibility heuristics.

## Risks

- LLM may over-link. Mitigation: deterministic guardrails plus "only strong may merge".
- Under-linking makes the demo flat. Mitigation: fixtures tuned to produce 2 links, 1
  possible, 1 conflict for the two-witness scenario.
