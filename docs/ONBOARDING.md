# Onboarding — LawAbidingAI

This is the fastest path from "new to the repo" to "can make a safe change".

## What the project is

LawAbidingAI (branded **Mason & Cole LLP** in the UI) is an AI-assisted multi-witness case
visualisation platform.

A case operator collects independent witness accounts. Each account is:

1. transcribed,
2. analysed into structured scene information,
3. clarified with a small number of neutral scene questions,
4. converted into a witness-specific illustrative video,
5. extracted into events,
6. placed on a shared chronological timeline.

The product **organises accounts**. It does not decide what happened, rank credibility, or
merge conflicting descriptions into one "correct" story.

## What it is not

- Not a reconstruction of an incident.
- Not a credibility or truth assessment.
- Not a verified-facts database.
- Not a replacement for evidence-management or court-admissibility processes.

Generated videos are labelled illustrative visualisations of one witness's account.

## Current state

| Phase | Scope | State |
|---|---|---|
| 0 | Repository, toolchain, scaffolds | complete |
| 1 | Auth, cases, witnesses, testimony intake, media | complete |
| 2 | Transcription, analysis, clarification, scene spec | complete |
| 3 | Individual video generation | complete |
| 4 | Event extraction, single-witness timeline | complete |
| 5 | Multi-witness correlation, conflicts, comparison | complete |
| 6 | Operator approval, versioning, audit | complete |
| 7 | UI polish, roles, presentation view | complete |
| 8 | Full test/deploy/demo pass | complete |

The backend has 92 passing tests. The frontend builds, type-checks and lints cleanly.

## The 30-minute catch-up

1. Read the root `README.md` for setup and the demo path.
2. Read `DESIGN.md` for the UI system; it supersedes the older UI steering document.
3. Read `ARCHITECTURE.md` in this folder.
4. Run the project (below) and complete the demo path once.
5. Read `DATA_MODEL.md` and follow one testimony through the tables.
6. Skim `BACKEND.md` and `FRONTEND.md`, then use their "where to change X" tables.
7. Read the relevant `.kiro/specs/` file before starting a phase-sized task.

## Setup

Prerequisites: Node 20+, Python 3.11, `uv`, Git, FFmpeg.

```powershell
# Terminal 1 — backend
cd backend
uv sync
uv run alembic upgrade head
uv run python -m app.db.seed
uv run uvicorn app.main:app --reload --port 8000

# Terminal 2 — frontend
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000/login>.

| Role | Email | Password |
|---|---|---|
| Operator | `operator@example.com` | `operator123` |
| Viewer | `viewer@example.com` | `viewer123` |

The seed is idempotent. It creates the fictional **Incident A - Shop Forecourt** case with
`W001` and `W002`.

For a richer manual test, use [`../case-files/README.md`](../case-files/README.md). It contains
six wedding witnesses, audio, reference images and expected results.

## Try the workflow

1. Sign in as the operator and open **Incident A - Shop Forecourt**.
2. Click the `W001` row to open the witness profile.
3. Choose **Add testimony**, keep the fixture scenario on **Auto**, use the sample transcript or
   record/upload audio, and submit.
4. In the testimony workspace, transcribe if needed, analyse, and answer any scene question.
5. Open the full **Analysis** and **Scene specification** pages to inspect structured detail.
6. Open **POV Studio**, generate the video, and watch the labelled clip.
7. Choose **Extract events**, then **Correlate events**.
8. Open **Review**, open W001's update, read the summary and **Review details**, then
   **Approve update**. This creates version V1.
9. Repeat for `W002` and approve it as V2. Open the **Timeline** to see linked events and
   conflicts, **Compare witnesses**, and **History** to open V1 and V2.
10. Sign in as the viewer to see the read-only experience: the approved timeline and history,
    with no review controls.

## The mental model

```text
Case
 └── Witness (W001, W002, ...)
      └── Testimony
           ├── audio media asset
           ├── transcript versions (original + corrections)
           ├── analysis record (scene data + image analyses)
           ├── clarification questions and answers
           ├── scene specification versions
           ├── video generation attempts → generated video asset
           └── observations ──► Events ──► Timeline
                                   ▲
                            TimelineUpdate (proposed)
```

The **observation** is the key join: it connects one witness's description and excerpt to an
event. A single event can hold observations from multiple witnesses. Nothing becomes part of
the approved timeline until an operator approves the update that proposed it. Each approval
creates a numbered, read-only `TimelineVersion` snapshot.

## Repository map

```text
backend/            FastAPI application
  app/api/routes/   thin HTTP endpoints
  app/core/         settings, auth, permissions, enums, errors
  app/db/           engine, session, seed
  app/models/       SQLAlchemy tables
  app/schemas/      Pydantic API and AI contracts
  app/services/     business logic and orchestration
  app/providers/    LLM, speech, video, storage adapters
  app/workers/      background job dispatcher
  alembic/          migrations
  tests/            pytest suite
frontend/           Next.js application
  app/              routes and screens
  components/       layout, UI primitives, testimony, timeline, media
  lib/              API client, session, formatting, recorder
  types/            shared API types
.kiro/              steering documents and phase specs (submission requirement)
docs/               master specification and this documentation
case-files/         manual demo case, transcripts, audio, reference images
DESIGN.md           implemented UI system
AGENTS.md           contributor rules
```

## Where to look for a task

| Task | Start here |
|---|---|
| Add an API endpoint | `docs/BACKEND.md` → "Adding an endpoint" |
| Change a database table | `docs/DATA_MODEL.md` → "Changing the schema" |
| Add a screen | `docs/FRONTEND.md` → "Adding a screen" |
| Change testimony intake | `frontend/components/testimony/AddTestimonyDrawer.tsx` |
| Change provider behaviour | `docs/BACKEND.md` → "Providers" |
| Understand a status stuck in the UI | `docs/ARCHITECTURE.md` → status machines |
| Understand proposed vs approved | `docs/ARCHITECTURE.md` → timeline staging |
| Work on Phase 5 (maintenance) | `.kiro/specs/05-event-extraction-correlation/requirements.md` |
| Work on approval/versioning | `.kiro/specs/07-approval-versioning/requirements.md`, `design.md` |
| Approval transaction | `backend/app/services/approval_service.py` |
| Version snapshots | `backend/app/services/timeline_version_service.py` |
| Change visual design | `DESIGN.md` first |

## Glossary

| Term | Meaning |
|---|---|
| **Case** | A container for witnesses, testimonies, media and timeline data |
| **Witness** | A case-scoped record identified as `W001`, `W002`, … |
| **Testimony** | One witness account, with original audio and/or transcript |
| **Transcript version** | Immutable text version; v1 is the original, later versions are corrections |
| **Observation** | A witness's description of one event, with excerpt, source and certainty |
| **Event** | A chronological node that groups observations |
| **Scene specification** | Versioned, validated description used to generate a video |
| **POV Studio** | The frontend name for the individual witness video screen |
| **Timeline update** | A batch of proposed timeline rows awaiting review |
| **Proposed** | Visible to operators, not part of the approved timeline |
| **Approved** | Timeline material an operator accepted; part of a version |
| **Timeline version** | Numbered read-only snapshot created by each approval (V1, V2, …) |
| **Upstream update** | Another witness's pending update a correlation link depends on; it must be decided first |
| **Source type** | Where a detail came from: testimony, clarification, image, correction, AI |
| **Certainty** | `explicit`, `corroborated`, `inferred`, `uncertain`, `unknown` |
| **Scenario key** | Demo-only selector that chooses deterministic mock fixtures |

## Local workflow

```powershell
# backend checks
cd backend
uv run pytest
uv run ruff check app tests

# frontend checks
cd frontend
npm run typecheck
npm run lint
npm run build
```

For a schema change:

```powershell
cd backend
uv run alembic revision --autogenerate -m "describe change"
# review the generated file before applying it
uv run alembic upgrade head
```

## Gotchas

1. **Mock mode is the default.** `PROVIDER_MODE=mock` forces all providers to mocks even if
   individual provider settings say otherwise. Tests always force mock mode.
2. **Proposed events are not approved events.** Viewers see only approved rows. Operators can
   request `include_proposed=true`. Approve updates in the order witnesses were correlated;
   a link to a still-pending update blocks approval with `upstream_update_pending`.
3. **Strong matches are reversible display links.** Neither correlation nor approval
   physically merges event rows; the read models merge them for display.
3. **`scenario_key` is not evidence.** It only selects mock fixtures. Never display it as a
   factual attribute.
4. **The original transcript is immutable.** Corrections append a new `transcript_version`;
   do not overwrite `testimony.transcript`.
5. **Media is private.** Never use public file URLs. Use `fetchMediaBlob` and the authenticated
   media components.
6. **Keep the Suspense boundary** in `frontend/app/(app)/layout.tsx`. `AppShell` uses
   `usePathname()`; removing it breaks the Next 16 production build.
7. **OneDrive is slow for `node_modules`.** Interrupted installs can truncate native binaries;
   reinstall `node_modules` if `next-swc` fails.
8. **The master spec moved.** It is now `docs/PROJECT_SPEC.md`.
9. **`/cases/[caseId]/intake` is a legacy redirect.** Testimony creation lives in
   `AddTestimonyDrawer` on the witness profile and testimony workspace.
10. **The authenticated UI is not the old slate/stone design.** Follow `DESIGN.md`; do not
    reintroduce the sidebar or the earlier palette.
