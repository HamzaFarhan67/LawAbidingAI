# Documentation

This directory is the working documentation for LawAbidingAI. It describes the code that
exists today, not the full product vision.

## Start here

1. **[ONBOARDING.md](ONBOARDING.md)** — the 30-minute catch-up for a new contributor.
2. **[ARCHITECTURE.md](ARCHITECTURE.md)** — how the system fits together.
3. **[DATA_MODEL.md](DATA_MODEL.md)** — every table, enum and relationship.
4. **[BACKEND.md](BACKEND.md)** — backend file guide and extension recipes.
5. **[FRONTEND.md](FRONTEND.md)** — routes, components, design system and patterns.
6. **[API.md](API.md)** — endpoint reference.
7. **[STATUS.md](STATUS.md)** — what is built, what is stubbed and what is next.

## Other sources of truth

| Document | Purpose |
|---|---|
| [`../docs/PROJECT_SPEC.md`](PROJECT_SPEC.md) | Master product specification |
| [`../DESIGN.md`](../DESIGN.md) | Implemented Heritage Juridique UI system |
| [`../AGENTS.md`](../AGENTS.md) | Repository rules for contributors and AI agents |
| [`../.kiro/steering/`](../.kiro/steering/) | Product, architecture, AI, UI, security and testing rules |
| [`../.kiro/specs/`](../.kiro/specs/) | Per-area specifications and task lists |
| [`../README.md`](../README.md) | Setup, demo path and status summary |
| [`../case-files/README.md`](../case-files/README.md) | Manual six-witness demo case |

## Precedence

When documents disagree, use this order:

1. `docs/PROJECT_SPEC.md` for product requirements.
2. `DESIGN.md` for the implemented authenticated UI.
3. `AGENTS.md` for contributor rules.
4. Code and tests for current behaviour.
5. The documents in this folder as a guide to the code.

If you change behaviour, update the matching document in the same change. A stale document is
worse than no document.
