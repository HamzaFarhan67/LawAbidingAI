# Testing Steering

## Principle

Test the invariants, not the framework. The highest-value tests are the ones that prove the
system cannot silently merge, overwrite or invent.

## Layers

| Layer | Tool | Focus |
|---|---|---|
| Unit | pytest | correlation scoring, temporal ordering, validation, permissions |
| Service/integration | pytest + SQLite temp DB + TestClient | full pipeline with mock providers |
| Contract | pytest | Pydantic rejects malformed AI output |
| Frontend build | `npm run build` | type safety, route compilation |
| E2E (stretch) | Playwright | two-witness demo path |

## Required backend tests

1. Create case → witness → testimony with audio; original asset retrievable.
2. Transcript correction appends a version; original text unchanged.
3. Analysis output validated; invalid JSON fails the job without writing partial scene data.
4. Clarification: one question at a time; answers stored; unknown answers preserved; cap
   enforced; no repeated question.
5. Scene specification includes source + certainty on attributes; unknown stays unknown.
6. Video generation is idempotent for the same scene spec; retry creates a new attempt;
   completed asset linked to testimony.
7. Event extraction produces proposed rows only.
8. Correlation: same event, different wording → `strong_match`.
9. Correlation: entering car vs exiting car → not merged; `possibly_same_event`.
10. Conflict detection: punch vs push → `action_conflict`, both excerpts retained.
11. Timeline query excludes proposed/rejected rows.
12. Approval: applies changes, creates version, writes audit, blocks duplicate approval (409).
13. Rejection: approved timeline unchanged, update retained as rejected.
14. Version history: V1 snapshot still readable after V2 approval.
15. Permissions: viewer cannot approve/upload; operator can; unauthenticated gets 401.
16. Provider failure: transcription/video failure surfaces status + retry.
17. Upload validation: wrong MIME, oversized file, too many images rejected.
18. Jury/presentation view excludes non-approved videos and proposed events.

## AI edge cases (fixtures)

- Same event, different words.
- Different events, similar words.
- Direct contradiction of action.
- Different appearance details.
- Approximate times only.
- Missing transition.
- Ambiguous pronouns ("he hit him").
- Incomplete testimony.
- Explicit uncertainty.
- Context image that does not depict the incident.

Assertions focus on preservation: uncertainty kept, separate rows kept, no fabricated time.

## Test data

- Fixtures under `backend/tests/fixtures/` mirror demo scenarios.
- A factory module creates cases/witnesses/testimonies quickly.
- Tests never touch the network; providers are injected.
- Use a temp SQLite file per test session and roll back per test.

## Frontend checks

- Type-check and build.
- Pure helpers (time labels, diff summary, badge mapping) unit-tested with Vitest once added.
- Accessibility spot checks: focus, contrast, labels on badges.

## Demo smoke script

`backend/scripts/demo_smoke.py` (or pytest marker `demo`) runs:
create demo case → seed two witnesses → run pipeline in mock mode → approve V1 → approve V2
→ assert combined timeline has lane per witness, one conflict, two videos, two versions.

Run before every recording and before submission.

## Definition of done

- No skipped tests hiding failures.
- Every non-negotiable in `product.md` has at least one test.
- Errors return actionable UI messages.
- Known limitations listed in README.
