# Agent Hooks

Kiro agent hooks will be added here once the current Kiro hook schema is confirmed from the
installed Kiro version. Do not invent a hook file format.

## Intended hooks (mapped to real commands)

| Trigger | Action | Command |
|---|---|---|
| Python file saved under `backend/app/**` | Lint + format check | `cd backend; uv run ruff check app` |
| Python service/model changed | Run backend tests | `cd backend; uv run pytest -q` |
| Pydantic schema changed | Validate schema contracts | `cd backend; uv run pytest tests/test_schemas.py -q` |
| TypeScript file saved under `frontend/**` | Type-check | `cd frontend; npx tsc --noEmit` |
| Before commit | Full gate | `cd backend; uv run pytest -q` + `cd frontend; npm run build` |

## Rules

- Hooks must be fast enough to run on save (target < 20 s).
- Hooks must never call paid AI providers or the network.
- A failing hook reports the failure; it must not rewrite application logic.
- Hook files are committed so judges can see actual usage.

## Status

Blocked on schema verification. Tracked in Phase 0/8 of `specs/README.md`.
