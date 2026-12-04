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
| 2 | Transcription, analysis, clarification, scene spec | **complete** |
| 3 | Individual video generation | **complete** |
| 4 | Event extraction, single-witness timeline | **complete** |
| 5 | Multi-witness correlation and conflicts | **complete** |
| 6 | Operator approval and versioning | **complete** |
| 7 | UI polish, roles, presentation view | **complete** |
| 8 | Testing, deployment, demo | **complete** |

## Documentation

New contributors start with [`docs/ONBOARDING.md`](docs/ONBOARDING.md). The rest of the set:

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system, flows, status machines
- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) — tables, enums, relationships
- [`docs/BACKEND.md`](docs/BACKEND.md) — backend file guide and recipes
- [`docs/FRONTEND.md`](docs/FRONTEND.md) — routes, components, design patterns
- [`docs/API.md`](docs/API.md) — endpoint reference
- [`docs/STATUS.md`](docs/STATUS.md) — implemented features, gaps and next work
- [`docs/SUBMISSION.md`](docs/SUBMISSION.md) — pre-submission checklist and demo flow

## Stack

- **Frontend:** React 19, Next.js (App Router), TypeScript, Tailwind CSS
- **Backend:** Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic
- **Database:** PostgreSQL (deployment) or SQLite (local development)
- **Storage:** local disk by default, S3-compatible adapter optional
- **AI providers:** deterministic mock providers by default; OpenRouter adapters for
  text, vision, speech-to-text and video are configuration-gated

## Repository layout

```text
backend/       FastAPI application, services, providers, tests
frontend/      Next.js application
.kiro/         Steering documents and specifications (required by the hackathon)
docs/          Product specification
case-files/    Copy-paste demo case, transcripts, audio and reference images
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

### Manual test case

[`case-files/README.md`](case-files/README.md) contains a second, richer fictional case
(“For Better, For Worse — The Wikström Wedding”) with six copy-paste witness transcripts,
synthesized audio, generated reference diagrams, expected clarification questions, expected
event counts and a test checklist. The six witnesses map to the `wedding-w1` … `wedding-w6`
mock scenarios, which the intake screen selects automatically from the case title.

### Live providers (OpenRouter)

Live adapters are included for text, vision, speech-to-text and video. They are off by
default; the test suite always forces mock providers. To enable them, set the provider
modes and model ids in `.env`:

```text
PROVIDER_MODE=live

# Text/vision/speech can stay mock if you only want a live video.
LLM_PROVIDER=mock
SPEECH_PROVIDER=mock

VIDEO_PROVIDER=openrouter
VIDEO_MODEL=bytedance/seedance-2.5-flash

OPENROUTER_API_KEY=...
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_VIDEO_DURATION=20
OPENROUTER_VIDEO_RESOLUTION=720p
OPENROUTER_VIDEO_ASPECT_RATIO=16:9
OPENROUTER_VIDEO_GENERATE_AUDIO=false
```

For full live text/vision/speech instead, set `LLM_PROVIDER=openrouter`,
`SPEECH_PROVIDER=openrouter`, and their model IDs.

Notes:

- The text operations use `LLM_MODEL`; image analysis uses the same OpenRouter adapter with
  `VISION_MODEL`, so choose a vision-capable model there.
- Choose models that support structured outputs. `anthropic/claude-haiku-5.5`,
  `openai/gpt-5-nano` and `google/gemini-2.5-flash-lite` are budget-friendly options.
- Speech-to-text and video endpoints require purchased OpenRouter credits. Audio input is
  blocked for free-tier keys even through a multimodal chat fallback, so the optional
  `SPEECH_FALLBACK_MODEL` only helps when audio access exists but the dedicated STT model
  fails. Video generation likewise returns `402` until credits are added.
- `bytedance/seedance-2.5-flash` supports 4–30-second clips at 480p/720p. The demo uses
  **20 seconds at 720p** so the viewer can see the setting, the action and the immediate
  aftermath. Longer clips cost more; check your OpenRouter key limit before a run.
- `google/veo-3.1-lite` supports 4, 6 and 8 seconds at 720p/1080p and is a lower-cost fallback
  for short clips. `heygen/heygen-video-1` is also available for short 480p clips.
- If you want to test the rest of the workflow without buying credits, set
  `SPEECH_PROVIDER=mock` and `VIDEO_PROVIDER=mock` while keeping the LLM and vision
  providers live.
- Video generation is asynchronous. The worker polls for up to
  `OPENROUTER_VIDEO_TIMEOUT_SECONDS`; a real clip can take 30 seconds to several minutes.
- Keep the mock providers for tests, offline demos and iteration. Switch to live providers
  when validating model behaviour and cost.

## Tests

```powershell
cd backend
uv run pytest
uv run ruff check app tests
```

The test suite forces `PROVIDER_MODE=mock`, so it never calls paid providers. OpenRouter
adapters are covered with an in-memory HTTP transport.

```powershell
cd frontend
npm run build
npm run lint
npm run typecheck
```

### Demo smoke test

With the backend running and seeded:

```powershell
cd backend
uv run python ../scripts/demo_smoke.py --case-title "Shop Forecourt"
```

It checks health, sign-in, case access, witnesses, testimonies and the presentation-filtered
timeline without writing data. Exit code `0` means the surface a reviewer touches is healthy.

## Deployment

`docker-compose.yml` runs PostgreSQL, the migrated FastAPI backend and the Next.js frontend:

```powershell
copy .env.example .env
# set SECRET_KEY to a long random value
docker compose up --build
```

- App: <http://localhost:3000>
- API health: <http://localhost:8000/api/health>
- Media persists in the `backend_media` volume; migrations run before Uvicorn starts.
- `NEXT_PUBLIC_API_BASE_URL` is inlined when the frontend image is built, so it must be an
  origin the browser can reach (the default `http://localhost:8000/api` works when ports are
  published locally).
- CI runs the backend test/lint suite and the frontend typecheck/lint/build on every push and
  pull request to `main` (`.github/workflows/ci.yml`).

This Compose file is a reference deployment, not a hardened court-production platform: it uses
a single Uvicorn process, local disk media and JWT in `localStorage`.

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
- Testimony intake by pasted transcript, uploaded audio, in-browser recording, or a mix
- Immutable original transcript plus append-only correction versions
- Async transcription through a deterministic mock speech provider
- Reference-image upload with usage roles (environment, evidence, context) and limits
- Structured testimony and image analysis, validated by Pydantic contracts
- Scene-focused clarification: one question at a time, forbidden-topic filtering,
  unknown answers preserved verbatim
- Clarification answers are applied to the scene specification (source-tagged) and to
  event extraction, without inventing new events
- Versioned scene specifications where every attribute keeps a source type, certainty
  label, and excerpt or explanation
- Individual illustrative MP4 generation through a mock FFmpeg provider: storyboard
  cards or up to three reference images, slow zoom, crossfades, burned-in caption,
  1280×720 H.264 output (the live Seedance path is 720p)
- Async generation with active-job deduplication, attempt cap, retry, and version-linked
  output assets that never overwrite previous clips
- Event extraction into proposed timeline rows with actors, objects, action, location,
  temporal label, excerpt, certainty and witness source
- Combined and individual-witness timeline views with witness lanes, chronological
  ordering, event cards, source excerpts, media links and a detail panel
- Operator-only proposed-event preview; viewers see approved rows only
- Review queue and update review: summary first, details on demand, approve or reject with
  a required reason; duplicate approval, pending upstream updates and missing correlation
  return clear 409s
- Approval in one transaction: staged rows become approved, a numbered timeline version is
  created with a snapshot, and audit entries are written; failures roll back and can be
  retried
- Version history with read-only snapshots (V1 stays readable after V2) and an operator audit
  API
- Presentation mode: `/cases/[caseId]/present` shows approved events only and clips an
  operator has explicitly cleared, with keyboard navigation and no review or processing
  controls
- Operator presentation toggle on the current generated clip; decisions are audited
- Viewer read-only enforcement across every mutation route
- Multi-witness correlation with six structured signals, strong/possible/ambiguous/no-match
  classifications and deterministic guardrails
- Conflict detection with both witness excerpts, corroboration classification and reversible
  strong-match links
- Witness comparison view aligned by event with not-observed cells and neutral badges
- Magic-byte upload validation, size limits, SHA-256 deduplication
- Local storage with authenticated media streaming (no public file URLs)
- Case dashboard, witness directory, witness profile, testimony workspace, full analysis and
  scene specification pages, audio playback, processing panels
- Idempotent demo seed
- GitHub Actions CI, Docker deployment and a non-destructive demo smoke script

## Demo path

1. Seed the database (above).
2. Start the backend and frontend.
3. Sign in as the operator and open **Incident A - Shop Forecourt**.
4. Open `W001` from the witness directory, then choose **Add testimony**. Keep **Auto** as the
   fixture scenario, use the sample transcript (or record/upload audio), and submit.
5. In the testimony workspace, transcribe if audio-only, analyse, and answer any scene question.
   Use the full **Analysis** and **Scene specification** links to inspect the structured detail.
6. Open **POV Studio**, choose **Generate video**, and watch the labelled illustrative clip.
7. Choose **Extract events**, then **Correlate events**. Open the **Timeline** to inspect
   proposed links and conflicts, then **Compare witnesses** to read the accounts side by side.
8. Open **Review**, open W001's update and choose **Approve update**. This creates V1. In POV
   Studio, mark the clip **Approve for presentation**.
9. Repeat for `W002`: add a testimony, analyse, answer the single scene question (which person
   pushed the other), build the scene, generate a video, extract events, and correlate. Approve
   W002's update to create V2. The timeline now shows corroborated events and the punch/push
   and north/east differences.
10. Open **History** to compare V1 and V2.
11. Open **Present** to show the approved chronology one event at a time. Use the arrow keys to
    navigate. Review, processing and version controls are not shown.
12. Sign out and sign in as the viewer: processing and review controls are hidden. The viewer
    sees the approved timeline, presentation view, version history, analysis, clarifications,
    scene specifications and generated clips.

## Roadmap

The MVP is complete through Phase 8: two witnesses, linked and conflicting events, individual
videos, an operator-approved versioned timeline, a filtered presentation view, CI and a
reference deployment. See [`docs/STATUS.md`](docs/STATUS.md) for future work.

## Licence

MIT — see [LICENSE](LICENSE).
