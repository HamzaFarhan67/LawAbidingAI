# .kiro

This directory is part of the Kiroween 2026 submission and **must be committed**.

- `steering/` — durable project rules that every implementation task must follow.
- `specs/` — per-area requirements, acceptance criteria, design notes and task lists.
- `hooks/` — agent hooks (added once the current Kiro hook schema is verified; see `hooks/README.md`).
- `agents/` — custom agent definitions (added when a phase justifies one; see `agents/README.md`).

## Reading order for any new task

1. `steering/product.md` — what we are building and what we refuse to build.
2. `steering/ai-behaviour.md` — non-negotiable AI behaviour.
3. `steering/architecture.md` — system boundaries and data ownership.
4. The matching file in `specs/`.
5. `steering/tech.md` — conventions and commands.

## Source of truth

`docs/PROJECT_SPEC.md` is the product source of truth. Every file here summarises or
operationalises it. If a steering/spec file conflicts with `docs/PROJECT_SPEC.md`,
`docs/PROJECT_SPEC.md` wins and the file must be corrected.

## Status

Implementation follows the phase plan in the repository README. Foundation (phase 0),
intake (phase 1), analysis (phase 2), individual video generation (phase 3), event
extraction / single-witness timeline (phase 4), multi-witness correlation (phase 5) and
operator approval / versioning (phase 6) are complete.
