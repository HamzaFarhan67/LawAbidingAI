# Custom Agents

Custom Kiro agents are optional and will only be added where they measurably help. Each
agent definition must be based on the verified Kiro agent schema at the time of creation.

## Planned agents

### AI Pipeline Agent
Scope: `backend/app/providers/**`, `backend/app/schemas/ai.py`,
`backend/app/services/*_analysis_service.py`.
Responsibilities: implement provider adapters, keep Pydantic contracts strict, ensure invalid
model output never persists, add fixture-based tests.
Guardrails: read `steering/ai-behaviour.md`; no invented provider endpoints or model IDs;
no paid calls in tests.

### Timeline and Data Agent
Scope: `backend/app/models/**`, `backend/app/services/{event_*,correlation_*,timeline_*,approval_*}.py`.
Responsibilities: event staging, correlation guardrails, chronology computation, approval
transactions, snapshot/version correctness.
Guardrails: read `steering/architecture.md`; never merge on text similarity alone; approved
rows are immutable.

### Frontend and UX Agent
Scope: `frontend/components/**`, `frontend/app/**`.
Responsibilities: implement screens per `steering/ui-ux.md`, progressive disclosure, badge
system, accessible states.
Guardrails: no dense dashboard, no colour-only meaning, no operator controls in viewer mode.

### Testing Agent
Scope: `backend/tests/**`, `frontend/**/*.test.ts`.
Responsibilities: acceptance coverage from `steering/testing.md`, provider failure cases,
permission tests, demo smoke script.

## Status

Definitions deferred until the Kiro agent schema is verified. The division above is the
working contract even when using a generic coding agent.
