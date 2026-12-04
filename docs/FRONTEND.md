# Frontend Guide

The frontend is a Next.js 16 App Router application. It is a client-rendered workspace:
pages fetch from the FastAPI backend after session hydration, then render with the Heritage
Juridique design system.

```powershell
cd frontend
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run lint
npm run build
```

`NEXT_PUBLIC_API_BASE_URL` defaults to `http://localhost:8000/api`.

## Route map

| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.tsx` | Redirects to `/login` |
| `/login` | `app/login/page.tsx` | Sign-in with demo-account shortcuts |
| `/cases` | `app/(app)/cases/page.tsx` | Case files, stats, new-case drawer |
| `/cases/[caseId]` | `app/(app)/cases/[caseId]/page.tsx` | Witness directory, add-witness drawer |
| `/cases/[caseId]/witnesses/[witnessId]` | `.../witnesses/[witnessId]/page.tsx` | Witness profile, testimony list, add-testimony drawer |
| `/cases/[caseId]/testimonies/[testimonyId]` | `.../testimonies/[testimonyId]/page.tsx` | Testimony workspace, processing, transcript, clarification, scene, events |
| `.../testimonies/[testimonyId]/analysis` | `.../analysis/page.tsx` | Full analysis read view |
| `.../testimonies/[testimonyId]/scene` | `.../scene/page.tsx` | Full scene specification view and build action |
| `.../testimonies/[testimonyId]/video` | `.../video/page.tsx` | POV studio, generation settings, video playback |
| `/cases/[caseId]/timeline` | `.../timeline/page.tsx` | Combined timeline and discrepancy matrix |
| `/cases/[caseId]/present` | `.../present/page.tsx` | Focused presentation view: approved events and cleared clips only |
| `/cases/[caseId]/comparison` | `.../comparison/page.tsx` | Side-by-side witness comparison |
| `/cases/[caseId]/intake` | `.../intake/page.tsx` | Legacy route; redirects to the case witness directory |
| `/cases/[caseId]/testimonies` | `.../testimonies/page.tsx` | Redirects to the first testimony |
| `/cases/[caseId]/pov` | `.../pov/page.tsx` | Redirects to the first testimony's POV studio |

Authenticated routes live in the `(app)` route group. Testimony creation lives in
`components/testimony/AddTestimonyDrawer.tsx`; reuse it instead of adding a new intake form.

The presentation route bypasses the normal workspace chrome inside `AppShell`: it renders a
minimal top bar with an exit link, so review, processing, version and operator controls are
absent. The page fetches `/cases/{id}/timeline?presentation=true` and supports arrow keys,
Home and End for navigation.

## Layout and session

`app/layout.tsx` loads global CSS, fonts and the `SessionProvider`.
`app/(app)/layout.tsx` wraps `AppShell` in `<Suspense>`.

Keep that Suspense boundary. `AppShell` uses `usePathname()`, and removing the boundary breaks
the Next 16 production build.

`components/layout/AppShell.tsx`:

- checks `useSession()` and redirects to `/login` when there is no session,
- extracts `caseId` from the path,
- renders the Mason & Cole top bar and case-scoped navigation
  (Case Files, Witnesses, Testimonies, POV Studio, Timeline),
- shows the signed-in user, role and sign-out,
- renders the shared footer.

Pages own their content container. There is no sidebar in the authenticated shell.

## API and session library

### `lib/api.ts`

- `API_BASE` from `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000/api`).
- `ApiError` with `status`, `code`, `field`.
- `apiFetch<T>(path, { method, token, body, formData })`.
  - Adds `Authorization: Bearer <token>`.
  - Sends JSON unless `formData` is supplied.
  - Parses the backend `{ detail: { code, message, field } }` error shape.
  - Never uses `cache`.
- `fetchMediaBlob(contentUrl, token)` fetches audio/image/video as a blob with auth.

### `lib/session.tsx`

- Stores `{ token, user }` in `localStorage` under `lawabidingai.session`.
- Uses `useSyncExternalStore` for hydration-safe session reads.
- Exposes `session`, `ready`, `signIn(email, password)` and `signOut()`.
- `useSession()` must be used inside `SessionProvider`.

There are no refresh tokens and no cookies. Treat the token as sensitive.

### `lib/format.ts`

- `processingMeta`, `generationMeta`, `certaintyMeta` — label + badge tone.
- `sourceLabel` — source type display label.
- `formatDateTime`, `formatBytes`, `roleLabel`, `humanize`.

### `lib/useRecorder.ts`

Browser `MediaRecorder` wrapper used by the add-testimony drawer. It returns recording state,
the blob and start/stop/reset helpers.

## Components

### Layout and UI

| Component | Purpose |
|---|---|
| `components/layout/AppShell.tsx` | Authenticated shell, nav, session guard, footer |
| `components/ui/primitives.tsx` | `Button`, `Badge`, `Card`, `StatCard`, `Field`, `Spinner`, `EmptyState`, `ErrorNote`, `Notice`, `Drawer` |

### Media

`components/media/AuthenticatedMedia.tsx`:

- `AuthenticatedAudio`
- `AuthenticatedImage`
- `AuthenticatedVideo`

Each fetches an authenticated blob and creates/revokes an object URL. Never put a raw storage
path or a public URL in the UI.

### Testimony

| Component | Purpose |
|---|---|
| `AddTestimonyDrawer.tsx` | Witness select, scenario selector, transcript, samples, recording, upload |
| `ProcessingActions.tsx` | Legacy transcribe/analyse controls; currently commented out in the testimony page, so check before reusing |
| `AnalysisPanel.tsx` | Entities, actions, spatial, temporal, viewpoint, uncertainty |
| `AttributeList.tsx` | Renders validated scene attributes with source/certainty |
| `ClarificationPanel.tsx` | One-question-at-a-time clarification flow |
| `ReferenceImages.tsx` | Image upload with usage role and limit feedback |
| `SceneSpecPanel.tsx` | Scene specification versions and attributes |
| `ExtractEvents.tsx` | Extract events, run correlation, poll for results, link to timeline/comparison |

### Timeline

| Component | Purpose |
|---|---|
| `TimelineGrid.tsx` | Reusable lane grid plus event cards; not currently imported — the timeline page composes its own lanes inline |
| `EventCard.tsx` | Compact event card used by `TimelineGrid` |
| `EventDetailPanel.tsx` | Observations, excerpts, certainty, conflicts, relationships, corroboration/inferences, media |

### UI primitives

`Button` variants: primary, secondary, ghost, danger. `Badge` tones: neutral, blue, green,
amber, red, gray. `Drawer` is the right-side 480px sheet used for adding cases, witnesses and
testimonies.

## Design system

`DESIGN.md` is the source of truth. Tokens live in `frontend/app/globals.css` under `@theme`.

- Canvas: `bg-parchment`; text: `text-espresso`; primary action: `bg-oxblood`.
- Borders: `border-linen`; surfaces: `surface-container-*`.
- Headings: `font-serif` (EB Garamond).
- Body: `font-sans` (Plus Jakarta Sans).
- IDs/metadata: `font-mono` (JetBrains Mono).
- Icons: Material Symbols Outlined via `.material-symbols-outlined`.

Do not reintroduce the old slate/stone sidebar design or invent new hex values. Legacy semantic
aliases (`canvas`, `ink`, `muted`, `accent`, `line`) remain for shared primitives; use them only
where already established.

## Data-fetching pattern

Pages are client components:

```tsx
const { session } = useSession();
useEffect(() => {
  if (!session) return;
  let active = true;
  Promise.all([
    apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
    apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
  ])
    .then(([loadedCase, loadedWitnesses]) => {
      if (!active) return;
      setCaseItem(loadedCase);
      setWitnesses(loadedWitnesses);
    })
    .catch((error) => { if (active) setError(...); })
    .finally(() => { if (active) setLoading(false); });
  return () => { active = false; };
}, [caseId, session]);
```

Rules:

- Use `apiFetch<T>` with the session token.
- Guard against unmounted updates with an `active` flag.
- Treat `404` as “not created yet” where the page supports an empty state
  (`optional()` helpers in testimony/analysis/scene pages).
- Do not call setState synchronously at the top of an effect; React 19 lint rejects it. Defer
  through a promise or async function.
- Long-running actions return `202`. `ExtractEvents` polls the event list; the video page
  refreshes generation state and exposes retry. There is no global polling framework.

## Roles in the UI

- `caseItem.role === "operator"` gates mutating controls.
- Viewers render a read-only experience.
- This is cosmetic only. The backend enforces every action.

## Comparison view

`app/(app)/cases/[caseId]/comparison/page.tsx`:

- selects two or more witnesses,
- optionally includes proposed material for operators,
- fetches `/cases/{id}/comparisons?witness_ids=…&include_proposed=…`,
- renders aligned event rows with one column per witness,
- shows `Not observed by this witness`, `Accounts differ`, `Corroborated`,
  `Possibly the same event` and `AI inference — review` as text badges,
- links back to the timeline.

The timeline header also links to this page, and `ExtractEvents` exposes the
`Correlate events` action.

## Adding a screen

1. Put the page under `frontend/app/(app)/...` so it inherits `AppShell`.
2. Use `useParams()` for route params.
3. Fetch through `apiFetch` with the session token.
4. Add loading, empty and error states.
5. Use heritage tokens and existing primitives; do not add a new palette.
6. Gate operator-only actions on the case role.
7. Add the route to `AppShell` navigation if it is a primary destination.
8. Update `docs/FRONTEND.md`, `docs/API.md` and `AGENTS.md` if the route map changes.
9. Run `npm run typecheck`, `npm run lint`, `npm run build`.

## Common frontend pitfalls

1. **Suspense**: keep the boundary in `app/(app)/layout.tsx`.
2. **Fonts**: ESLint warns about the Google Fonts link in `app/layout.tsx`; this is expected.
3. **Hydration**: session is hydrated from `localStorage`; render a loading state until `ready`.
4. **Media**: always use authenticated blobs; `<audio src="/api/...">` cannot send the bearer
   token.
5. **Next 16 cache components**: do not add `usePathname`/`useSearchParams` above the existing
   Suspense boundary.
6. **Drawers**: reuse `Drawer`; do not build a second modal system.
7. **Stale types**: `types/api.ts` must match backend Pydantic schemas. Update both together.

## Quality gates

- `npm run typecheck`
- `npm run lint` (font warnings are expected)
- `npm run build`
- Manual check at 1280×800 and 1920×1080 for new screens
