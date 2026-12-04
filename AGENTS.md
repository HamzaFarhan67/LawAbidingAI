# AGENTS.md

Guidance for AI agents and contributors working in this repository.

## Read first

1. `docs/ONBOARDING.md` — the contributor catch-up and file guide.
2. `DESIGN.md` — the implemented Heritage Juridique UI system (tokens, shell, screens, caveats).
3. `docs/PROJECT_SPEC.md` — the product/master specification.
4. `.kiro/steering/` — product, architecture, tech, AI-behaviour, security, testing rules.
5. `README.md` — setup, demo path, status.

`DESIGN.md` supersedes the earlier slate/stone UI direction described in
`.kiro/steering/ui-ux.md`. Do not reintroduce the old sidebar or palette.

## Project

Evince (repository: LawAbidingAI). An AI-assisted multi-witness case visualisation platform:
testimonies → transcription/analysis/clarification → witness-specific illustrative video →
shared, versioned, chronological case timeline. The product organises accounts; it never
decides what happened. Preserve uncertainty, provenance and operator approval.

## Stack

- Frontend: Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS v4.
- Backend: Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic.
- DB: PostgreSQL (deploy) / SQLite (local). Storage: local disk by default.
- AI providers: deterministic mocks by default; live adapters config-gated.

## Repository layout

```text
backend/            FastAPI app, services, providers, tests, alembic
frontend/
  app/              routes (see screen map below)
  components/       layout, ui, testimony, timeline, media
  lib/              api client, session, format, cn
  types/api.ts      shared API types
.kiro/              steering + specs (required by hackathon)
docs/               master spec
case-files/         demo case, transcripts, audio, reference images
DESIGN.md           implemented design system
AGENTS.md           this file
```

## Commands

```powershell
# Backend (from backend/)
uv sync
uv run uvicorn app.main:app --reload --port 8000
uv run pytest
uv run ruff check app tests
uv run alembic upgrade head
uv run python -m app.db.seed

# Frontend (from frontend/)
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm run lint
npm run build
```

Demo accounts: `operator@example.com / operator123`, `viewer@example.com / viewer123`.

## Quality gates

Before declaring work done:

1. `npm run typecheck` passes.
2. `npm run lint` has no errors (font warnings in `app/layout.tsx` are expected).
3. `npm run build` passes.
4. Backend: `uv run pytest` and `uv run ruff check app tests` pass when backend changed.
5. No raw provider errors/stack traces in UI; empty/loading/error states handled.

## Backend integration (frontend)

- All HTTP goes through `lib/api.ts` (`apiFetch`, `ApiError`, `fetchMediaBlob`).
  Base URL: `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000/api`).
- Auth: `lib/session.tsx` stores `{ token, user }` in localStorage; use `useSession()`.
  Send `Authorization: Bearer <token>` via `apiFetch({ token })`.
- Roles: `operator` can mutate; `viewer` is read-only (and covers judge/lawyer). Gate UI
  actions on the case role (`caseItem.role === "operator"`) AND rely on backend enforcement.
- Long-running work (transcribe/analyse/generate) returns `202` and is polled; see the
  testimony and POV pages for the poll pattern.
- Types live in `types/api.ts`. Prefer typed `apiFetch<T>(...)`; do not use `any`.

## Frontend conventions

- Design: follow `DESIGN.md`. Use heritage tokens (`bg-parchment`, `text-espresso`,
  `bg-oxblood`, `border-linen`, `surface-container-*`) rather than new hex values.
- Typography: EB Garamond via `font-serif` for headings; Plus Jakarta Sans body; Inter for
  micro labels; JetBrains Mono for IDs. Use the standard Tailwind scale + arbitrary values;
  the Stitch named `text-headline-*` / `font-headline-*` / `space-*` utilities are **not**
  generated — do not use them.
- Icons: Material Symbols Outlined via `.material-symbols-outlined` (loaded in root layout).
- Shell: `components/layout/AppShell.tsx` (sticky top nav + footer). Pages own their content
  container. Drawers are right-side 480px sheets with an overlay and labelled dialog.
- State/formatting helpers: `lib/format.ts` (`processingMeta`, `certaintyMeta`, `sourceLabel`,
  `formatDateTime`, `formatBytes`, `roleLabel`).
- Copy: neutral legal language. Never "proven/verified/true version/credible/lying". Use
  "described / reported / observed / accounts differ / unverified / illustrative visualisation".

## Next.js notes (important)

- `app/(app)/layout.tsx` wraps `AppShell` in `<Suspense>` because `AppShell` uses
  `usePathname()`. Keep the Suspense boundary — removing it breaks the production build
  (CLIENT_HOOK_DYNAMIC in Next 16 cache-components prerender).
- Authenticated routes use the `(app)` route group; they are client components that fetch via
  `apiFetch` after session hydration.
- Media (audio/image/video) is fetched as an authenticated blob via
  `components/media/AuthenticatedMedia.tsx`; never use public file URLs.

## Screen map

| Screen | Route | File |
|---|---|---|
| Case files + Add case drawer | `/cases` | `app/(app)/cases/page.tsx` |
| Witness directory + Add witness drawer | `/cases/[caseId]` | `app/(app)/cases/[caseId]/page.tsx` |
| Witness profile + Add testimony drawer | `/cases/[caseId]/witnesses/[witnessId]` | `.../witnesses/[witnessId]/page.tsx` |
| Testimony workspace + Add testimony drawer | `/cases/[caseId]/testimonies/[testimonyId]` | `.../testimonies/[testimonyId]/page.tsx` |
| Full testimony analysis | `/cases/[caseId]/testimonies/[testimonyId]/analysis` | `.../testimonies/[testimonyId]/analysis/page.tsx` |
| Full scene specification | `/cases/[caseId]/testimonies/[testimonyId]/scene` | `.../testimonies/[testimonyId]/scene/page.tsx` |
| Combined timeline / discrepancy matrix | `/cases/[caseId]/timeline` | `.../timeline/page.tsx` |
| Presentation view (approved only) | `/cases/[caseId]/present` | `.../present/page.tsx` |
| Witness comparison | `/cases/[caseId]/comparison` | `.../comparison/page.tsx` |
| Witness POV studio | `/cases/[caseId]/testimonies/[testimonyId]/video` | `.../video/page.tsx` |
| Review queue (operator) | `/cases/[caseId]/review` | `.../review/page.tsx` |
| Update review: summary, details, approve/reject (operator) | `/cases/[caseId]/review/[updateId]` | `.../review/[updateId]/page.tsx` |
| Version history | `/cases/[caseId]/versions` | `.../versions/page.tsx` |
| Read-only version snapshot | `/cases/[caseId]/versions/[versionId]` | `.../versions/[versionId]/page.tsx` |
| Testimony intake (legacy) | `/cases/[caseId]/intake` | redirects to the witness directory |
| Testimonies / POV shortcuts | `.../testimonies`, `.../pov` | redirect to first testimony |

Testimony creation lives in `components/testimony/AddTestimonyDrawer.tsx` (witness select,
transcript, sample fixtures, browser recording, audio upload). Reuse it rather than adding new
intake forms. Witness table rows navigate to the witness profile.

Approval UI lives in `components/approvals/` (`ApprovalSummary`, `Breadcrumb`). The Review nav
item shows only for operators; pages also check `caseItem.role` and the backend returns 403.
Read `ApiError.details.blocking_update_ids` for `upstream_update_pending` 409s.

## Known gaps

- Backend has no fields for case reference/practice area, witness role/email/phone, or exhibit
  metadata. UI renders them for design fidelity; only supported values persist. Extend the
  backend model + schemas before claiming these work.
- Timeline blocks are positioned by event order, not exact timestamps.
- POV schematic/telemetry is illustrative; the generated MP4 is the real output.
- Approval is all-or-nothing per update. Two pending updates that each cite the other block
  each other; rejecting one releases the other.
- `/login` is outside the new shell and may need a future design pass; `/` redirects to
  `/login`.

## Do not

- Do not reintroduce the previous sidebar/slate/stone UI or invent a new palette.
- Do not trust AI output without Pydantic validation; do not merge conflicting accounts.
- Do not bypass operator approval or mutate approved timeline rows directly.
- Do not commit `.env`, secrets, media files, or `node_modules`.
- Do not add new dependencies casually; the stack is intentionally lean.
