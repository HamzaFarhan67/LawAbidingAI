# Technology Steering

## Local toolchain (verified on this machine)

- Node.js 24.x, npm 11.x
- Python 3.11.x
- uv 0.10.x (backend dependency and environment manager)
- Git 2.53
- FFmpeg 8.x (available — used by the mock video provider)
- Docker 29.x (optional, for PostgreSQL)

## Stack

### Frontend
- Next.js (App Router), React, TypeScript `strict`.
- Tailwind CSS for styling.
- Hand-rolled small primitives (`Button`, `Card`, `Badge`, `Tabs`, `Panel`) instead of a
  full component-library install. Reason: fewer moving parts, tighter visual control.
- `lucide-react` for icons only.
- No React Flow in the MVP. Timeline lanes are a CSS grid/flex layout.

### Backend
- Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0 (sync sessions), Alembic.
- Managed with uv: `pyproject.toml` declares dependencies, `uv.lock` pins them, and
  `uv sync` is the single setup command.
- `uvicorn` for serving.
- Background work via `BackgroundTasks` + a DB-backed `processing_jobs` table.
  No Redis/Celery for the MVP.

### Database
- PostgreSQL in deployment.
- SQLite allowed for local development and offline demo through `DATABASE_URL`.
- Use SQLAlchemy `JSON` (portable), not PostgreSQL-only `JSONB`, so both work.
- Every important entity is a relational table. JSON is only for flexible AI attributes,
  provider metadata and version snapshots.

### Storage
- `StorageProvider` interface with two implementations:
  - `LocalStorageProvider` (default): files under `backend/var/media/`, served only through
    an authenticated endpoint.
  - `S3StorageProvider` (optional): any S3-compatible bucket, activated by env.
- Never expose raw storage paths or unsigned public URLs.

### AI providers
- Interfaces: `LLMProvider`, `SpeechProvider`, `VisionProvider`, `VideoProvider`.
- `Mock*Provider` implementations are the **default**. They are deterministic and read
  fixtures from `backend/app/providers/mock/fixtures/`.
- OpenRouter adapters are implemented for text (including image analysis), speech-to-text
  and video. They are selected with `LLM_PROVIDER=openrouter`, `SPEECH_PROVIDER=openrouter`
  and `VIDEO_PROVIDER=openrouter`, with model ids supplied by env.
- Real adapters are configuration-selected and were added only after the vendor's current
  docs were checked. **No hardcoded model IDs, endpoints or capability claims.**
- Provider selection lives in `core/config.py`; business logic never imports a vendor SDK.

## Repository layout

```text
backend/
  app/
    main.py
    api/routes/            # thin HTTP layer only
    core/                  # settings, auth, permissions, enums
    db/                    # session, base, seed
    models/                # SQLAlchemy models
    schemas/               # Pydantic request/response + AI contracts
    services/              # business logic
    providers/{llm,speech,vision,video,storage}/
    workers/               # background job entry points
  tests/
  alembic/
  var/media/               # git-ignored local storage
frontend/
  app/                     # routes
  components/{layout,timeline,witnesses,events,media,approvals,ui}/
  lib/                     # api client, formatting, constants
  types/                   # OpenAPI-derived or hand-written shared types
.kiro/
docs/PROJECT_SPEC.md       # master specification
case-files/                # copy-paste demo case material
README.md
LICENSE
```

The master specification lives at `docs/PROJECT_SPEC.md`; demo case material lives under
`case-files/`.

## Commands

```powershell
# backend (from backend/)
uv sync                                      # create .venv and install the lock
uv run uvicorn app.main:app --reload --port 8000
uv run pytest
uv run ruff check app tests
uv run alembic upgrade head

# frontend (from frontend/)
npm install
npm run dev                                  # http://localhost:3000
npm run build
npm run lint
```

Python dependencies live in `backend/pyproject.toml` and are locked in `backend/uv.lock`.
`backend/.python-version` pins Python 3.11. Do not add `requirements.txt` or hand-managed
virtualenv instructions; `uv sync` is the single setup command.

## Configuration

`.env.example` documents every variable. Never commit `.env`.

```text
APP_ENV=development
DATABASE_URL=sqlite:///./var/app.db
SECRET_KEY=change-me
CORS_ORIGINS=http://localhost:3000

PROVIDER_MODE=mock            # mock | live
LLM_PROVIDER=mock
LLM_MODEL=
LLM_BASE_URL=
SPEECH_PROVIDER=mock
SPEECH_MODEL=
VISION_PROVIDER=mock
VIDEO_PROVIDER=mock
STORAGE_PROVIDER=local
MEDIA_ROOT=./var/media
MAX_UPLOAD_MB=25
MAX_IMAGES_PER_TESTIMONY=6
MAX_CLARIFICATION_QUESTIONS=4
```

`GOOGLE_API_KEY` exists in the host environment. Do not assume it is usable, do not
hardcode a model name, and do not enable live mode by default.

## Conventions

- Python: type hints everywhere, Pydantic at every boundary, service functions return
  domain objects, routes only translate HTTP.
- TypeScript: no `any` in application code; explicit response types; one `api.ts` client.
- IDs: UUIDv4 strings. Witness display identifiers (`W001`) are separate and stable per case.
- Timestamps: UTC ISO-8601; display in local time with an explicit label.
- Errors: structured `{ "detail": { "code", "message", "field?" } }`.
- Never log full transcripts or file contents at info level.
- Keep `.kiro/` out of `.gitignore`.

## Quality gates before each phase is declared done

1. Backend imports cleanly and app boots via `uv run`.
2. `uv run pytest` passes.
3. Frontend `npm run build` passes.
4. Demo path for the phase works against mock providers.
5. Docs updated and known limitations recorded.
