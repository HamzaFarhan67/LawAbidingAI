# 01 — Foundation

## Context

Nothing exists in the repository except `docs/PROJECT_SPEC.md` and empty `backend/` `frontend/`
directories. This spec establishes the runnable skeleton and the case/witness/testimony
records the rest of the system depends on.

## Requirements

- R1. Repository is a git repo with MIT licence, README, `.gitignore` that does **not**
  ignore `.kiro`, and `.env.example`. Backend dependencies are managed by uv:
  `pyproject.toml`, committed `uv.lock`, and `.python-version` (3.11), so `uv sync` is the
  single setup command.
- R2. FastAPI app boots with `/api/health`, OpenAPI docs and structured error responses.
- R3. SQLAlchemy models + Alembic migration for: users, cases, case_memberships, witnesses,
  testimonies, transcript_versions, media_assets, processing_jobs, audit_logs.
- R4. JWT login; seeded operator and viewer accounts; role dependency on every route.
- R5. Operator can create/list/read cases, register witnesses (`W001`…), create testimonies,
  upload audio and reference media.
- R6. Media is stored through `StorageProvider` and served only via an authenticated endpoint.
- R7. Next.js app builds and provides the app shell: sidebar, case header, empty states.
- R8. Seed script creates the demo case and two witnesses without testimonies.

## User stories

- As an operator I can create a case and add witnesses so I can begin intake.
- As an operator I can upload a witness audio file and see it attached to the testimony.
- As a viewer I can log in and read a case but cannot upload or change anything.
- As a developer I can run one command for backend and one for frontend and get a working shell.

## Acceptance criteria

- `POST /api/auth/login` with seeded operator returns a token; bad password returns 401.
- `uv sync` from `backend/` creates the environment; `uv run pytest` passes.
- Viewer token calling `POST /api/cases` returns 403.
- Creating a case returns it in `GET /api/cases` for a member only.
- Registering two witnesses yields identifiers `W001`, `W002` unique per case.
- Uploading a 2 MB WAV creates an `audio` asset; `GET /api/media/{id}/content` streams it.
- Uploading a 40 MB file or `text/html` returns 422 with a readable message.
- Non-member requesting a case gets 404.
- Frontend `npm run build` succeeds; `/cases` renders seeded case for operator.
- `git check-ignore .kiro` returns nothing.

## Technical design

- `models/`: `user.py`, `case.py`, `witness.py`, `testimony.py`, `media_asset.py`,
  `transcript_version.py`, `job.py`, `audit.py`.
- `core/security.py`: bcrypt verify, JWT encode/decode, `get_current_user`.
- `core/permissions.py`: `require_operator`, `require_case_member`, `require_case_operator`.
- `services/case_service.py`, `witness_service.py`, `testimony_service.py`,
  `storage_service.py`, `audit_service.py`.
- `providers/storage/{base,local,s3}.py`; `local` is default.
- Uploads validated by magic bytes and size; SHA-256 stored.
- Witness identifiers generated inside the service transaction.
- Frontend: `app/(app)/layout.tsx` shell, `lib/api.ts` fetch wrapper with token, `lib/auth.ts`
  demo login, `components/layout/*`, `components/ui/*`.

## Tasks

1. `git init`, LICENSE (MIT), `.gitignore`, `.env.example`, README skeleton.
2. Backend scaffold: settings, DB session, base model, health route, error handler.
3. Models + Alembic initial migration.
4. Auth: login, me, seeded users, JWT dependency, permission helpers.
5. Case + witness + testimony CRUD with membership checks.
6. Storage abstraction + local provider + upload/list/content endpoints.
7. Audit service used by create/upload actions.
8. Seed script and `docker-compose.yml` for optional PostgreSQL.
9. Frontend scaffold, Tailwind, UI primitives, shell, login, case list/dashboard.
10. README: setup, env, demo credentials, run commands.

## Out of scope

Processing, AI, timeline (later specs). Password reset, SSO, multi-org tenancy.

## Risks

- OneDrive path can slow `node_modules` and file watching. Mitigation: keep `node_modules`
  local, or move the project out of OneDrive for development.
- Windows path/encoding issues: use UTF-8 and pathlib.
