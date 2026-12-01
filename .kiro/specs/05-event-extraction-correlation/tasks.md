# Implementation Tasks — Phase 5

- [x] 1. Add structured event fields (`actors`, `objects`, `action`) to events/observations,
      relationships (`match_class`, `upstream_update_ids`), conflicts (witnesses/excerpts/upstream),
      inferences table, and `requires_correlation`.
- [x] 2. Map `ExtractedEvent` structured fields into Event and Observation on extraction.
- [x] 3. Add correlation Pydantic contracts and provider operations (`correlate_events`,
      `detect_conflicts`) with mock fixtures and OpenRouter prompts.
- [x] 4. Build the six-signal feature builder and match classifier.
- [x] 5. Build correlation service: candidate set, guardrails, best-strong selection,
      relationship writes, conflict detection, corroboration inferences, summary and audit.
- [x] 6. Add correlation job type, endpoint, retry/dedupe and failure rollback.
- [x] 7. Add supersede invalidation and `requires_correlation`.
- [x] 8. Merge strong links in timeline read model; expose conflicts/inferences/match classes.
- [x] 9. Add comparison service, schema and endpoint.
- [x] 10. Add comparison frontend and correlate action; add timeline link.
- [x] 11. Add shop correlation/conflict fixtures and an enter/exit guardrail test.
- [x] 12. Add `test_phase5.py`; run backend tests, ruff, frontend typecheck/lint/build.
- [x] 13. Update API/STATUS/ONBOARDING docs.
