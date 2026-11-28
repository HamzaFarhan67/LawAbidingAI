# LawAbidingAI

**Multi-witness case visualisation and chronological timeline.**

LawAbidingAI turns independent witness testimonies into source-linked, witness-specific
illustrative videos and organises them on one shared, versioned case timeline. It does not
decide what happened. It preserves who described what, where accounts agree, where they
differ, and what remains unknown.

> **Prototype notice.** This is a hackathon project built with fictional demonstration data.
> Generated videos are illustrative visualisations of one witness's account — not recordings
> or reconstructions of an incident. Nothing here is a finding of fact or a determination of
> credibility.

## Status

| Phase | Scope | State |
|---|---|---|
| 0 | Repository, toolchain, app scaffolds, health checks | **complete** |
| 1 | Auth, cases, witnesses, testimony intake, media | **complete** |
| 2 | Transcription, analysis, clarification, scene spec | planned |
| 3 | Individual video generation | planned |
| 4 | Event extraction, single-witness timeline | planned |
| 5 | Multi-witness correlation and conflicts | planned |
| 6 | Operator approval and versioning | planned |
| 7 | UI polish, roles, presentation view | planned |
| 8 | Testing, deployment, demo | planned |

## Stack

- **Frontend:** React 19, Next.js (App Router), TypeScript, Tailwind CSS
- **Backend:** Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic
- **Database:** PostgreSQL (deployment) or SQLite (local development)
- **Storage:** local disk by default, S3-compatible adapter optional
- **AI providers:** deterministic mock providers by default; live adapters are
  configuration-gated and added only after vendor documentation is verified

## Repository layout

```text
backend/       FastAPI application, services, providers, tests
frontend/      Next.js application
.kiro/         Steering documents and specifications (required by the hackathon)
PROJECT_SPEC.md
```

## Prerequisites

- Node.js 20+ (verified with 24.x)
- Python 3.11 (pinned by `backend/.python-version`)
- [uv](https://docs.astral.sh/uv/) 0.10+ (verified with 0.10.6)
- Git
- FFmpeg (used by the mock video provider)
- Optional: Docker for PostgreSQL

## Local setup

### Backend

```powershell
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

`uv sync` creates `backend/.venv`, installs the locked runtime and development dependencies,
and is the only Python setup step. `uv.lock` is committed; use `uv sync --frozen` in
deployments or CI.

Add a backend dependency with `uv add <package>` from `backend/`. Upgrade the lock with
`uv lock --upgrade`. Do not hand-edit `.venv` or add `requirements.txt`.

Health check: <http://localhost:8000/api/health>  
API docs: <http://localhost:8000/docs>

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

App: <http://localhost:3000>

### Environment

```powershell
copy .env.example .env
```

SQLite works with zero setup. For PostgreSQL, run `docker compose up -d db` and set:

```text
DATABASE_URL=postgresql+psycopg://lawabiding:lawabiding@localhost:5432/lawabiding
```

### Seed the demo case

```powershell
cd backend
uv run python -m app.db.seed
```

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Operator | `operator@example.com` | `operator123` |
| Viewer | `viewer@example.com` | `viewer123` |

The seed applies Alembic migrations, then creates the fictional case
“Incident A - Shop Forecourt” with witnesses `W001` and `W002`. It is idempotent and never
deletes records. Override the passwords with `DEMO_OPERATOR_PASSWORD` and
`DEMO_VIEWER_PASSWORD`.

## Tests

```powershell
cd backend
uv run pytest
uv run ruff check app tests
```

```powershell
cd frontend
npm run build
npm run lint
npm run typecheck
```

## Troubleshooting

**`next-swc... is not a valid Win32 application`** — `node_modules` is truncated or
corrupted, usually after an interrupted install or cloud-sync conflict. Remove and reinstall:

```powershell
cd frontend
Remove-Item -Recurse -Force node_modules
npm install
```

The project directory is inside OneDrive; large `node_modules` installs are noticeably slower
and can be interrupted. If problems persist, develop from a path outside OneDrive.

## How Kiro is used

- `.kiro/steering/` defines product, architecture, AI behaviour, UI, security and testing rules.
- `.kiro/specs/` contains eight area specifications with requirements, acceptance criteria,
  design and tasks.
- Hooks and custom agents are documented but not fabricated: their configuration will be added
  once the installed Kiro schema is verified.

## What works now

- Operator and viewer sign-in with backend-enforced case permissions
- Case creation, witness registration with automatic `W001` identifiers
- Testimony intake by pasted transcript, uploaded audio, or both
- Immutable original transcript plus append-only correction versions
- Magic-byte upload validation, size limits, SHA-256 deduplication
- Local storage with authenticated media streaming (no public file URLs)
- Case dashboard, witness list, testimony view, audio playback
- Idempotent demo seed

## Demo path

1. Seed the database (above).
2. Start the backend and frontend.
3. Sign in as the operator and open **Incident A - Shop Forecourt**.
4. Choose **Start intake** on `W001`, use **Fill W001 sample**, attach an audio file, and submit.
5. Add a transcript correction and confirm the original remains available.
6. Sign out and sign in as the viewer: the same case is readable, with no intake or
   correction controls.

## Roadmap

The MVP cut line is the end of Phase 6: two witnesses, linked and conflicting events,
individual videos, an operator-approved timeline and version history.

## Licence

MIT — see [LICENSE](LICENSE).
