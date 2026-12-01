# Design System — Heritage Juridique (Mason & Cole LLP)

This is the implemented UI system for the authenticated workspace. It was ported from the
Google Stitch "visual moodboard" export (`heritage_juridique` / `case_intelligence`) and the
eight provided screens, then wired to the FastAPI backend.

The source of truth for tokens is `frontend/app/globals.css`. The shell is
`frontend/components/layout/AppShell.tsx`.

## Brand & principles

- **Editorial modernism.** Warm parchment canvas, oxblood primary, espresso text, serif
  headings. Quiet, dense, authoritative — a litigation instrument, not an AI dashboard.
- **Provenance first.** Every screen foregrounds witness identity, source status and
  uncertainty. Never present generated media as fact.
- **Restraint.** Thin linen borders, low elevation, one primary action per screen.
  No gradients, glassmorphism, neon or decorative animation.
- **Progressive disclosure.** Summary → detail → raw source. Dense metadata in small caps.

## Colour tokens

Defined in `frontend/app/globals.css` under `@theme`. Use these token classes
(`bg-parchment`, `text-oxblood`, etc.) rather than raw hex values in new UI.

### Heritage palette

| Token | Hex | Use |
|---|---|---|
| `parchment` | `#F8F1E7` | Page canvas / main background |
| `espresso` | `#3E2723` | Primary text, headings, deep structure |
| `linen` | `#D8C3A5` | Borders, table headers, sand surfaces |
| `linen-light` / `linen-subtle` | `#F0E5D7` / `#EAE0D1` | Nested surfaces and fills |
| `saddle` | `#8B6B4A` | Secondary text, metadata, icons |
| `oxblood` | `#6B2C2C` | Primary actions, active nav, critical citations |
| `oxblood-dark` | `#552121` | Primary hover |
| `discrepancy` | `#9C413D` | Conflict emphasis |

### Surface tiers (Material heritage tokens)

| Token | Hex | Use |
|---|---|---|
| `surface-container-lowest` | `#ffffff` | Cards, tables, panels |
| `surface-container-low` | `#faf3e9` | Inset rails, secondary panels |
| `surface-container` | `#f4ede3` | Chips, muted blocks |
| `surface-container-high` / `-highest` | `#eee7dd` / `#e8e2d8` | Dividers, progress tracks |
| `on-surface` / `on-surface-variant` | `#3E2723` / `#534342` | Text / secondary text |
| `outline-variant` | `#D9C1C0` | Hairlines, dashed borders |
| `primary` / `primary-container` | `#6B2C2C` | Oxblood actions and banners |
| `primary-fixed` | `#FFDAD8` | Selected/active tints |
| `secondary` / `secondary-container` | `#745853` / `#FED7D0` | Draft / needs-review states |
| `tertiary` / `tertiary-fixed` | `#3C250A` / `#FFDCBC` | Variance callouts, sand notes |
| `error-container` | `#FFDAD6` | Critical/conflict badges |

Legacy semantic aliases remain in the theme (`canvas`, `surface`, `ink`, `muted`,
`accent`, `line`, `sunken`, `tan`) and are used by shared primitives and older panels.
They resolve to the same heritage values.

### Status conventions

Status is always conveyed by a label plus a shape/dot, never colour alone.

- **Active / settled** — soft green standard utilities / `surface-container` chip.
- **Needs review / draft** — `secondary-container` + `on-secondary-container`, or amber tint.
- **Discrepancy / conflict** — `oxblood` / `primary-container` / `error-container`.
- **Finalised** — `surface-container` with a `secondary` dot.
- **Not collected / unknown** — muted `surface-container-high`.

Note: the case-file cards intentionally use standard `emerald-*` / `amber-*` utilities from the
Stitch markup; the rest of the app uses the heritage tokens above.

## Typography

Loaded via Google Fonts `<link>` in `frontend/app/layout.tsx`.

| Role | Family | Usage |
|---|---|---|
| Display / headings | **EB Garamond** (`font-serif`) | Page titles, case names, quotations, editorial headers |
| Interface / body | **Plus Jakarta Sans** (`font-sans`) | Body copy, labels, controls |
| Micro labels | **Inter** | Uppercase tracked metadata, table headers |
| IDs / timestamps | **JetBrains Mono** (`font-mono`) | Case refs, docket IDs, versions, hashes |

Implemented sizes use standard Tailwind + arbitrary values (e.g. `text-4xl`,
`text-[32px] leading-[40px]`, `text-[11px] tracking-widest`). The Stitch named
`font-headline-*` / `text-headline-*` / `space-*` utilities are **not** relied on; keep using
the standard Tailwind scale.

## Shell & layout

`AppShell` wraps every authenticated route:

- Sticky top bar (64px, `#F4EDE2`): Mason & Cole brand, pill navigation
  (Case Files · Witnesses · Testimonies · POV Studio · Timeline), Privileged tag,
  notifications, user initials/role, sign-out.
- Active nav uses a `linen` pill with an oxblood dot; links are case-scoped when a case is open.
- Content: each page owns its container (`max-w-7xl` for case/witness, full-width with
  `px-8` for timeline/testimony/POV).
- Footer: confidential work-product line and archival links.
- `/` redirects to `/login`; the sign-in screen sits outside the shell and retains the
  earlier token styling.

## Screens & routes

| Screen | Route | File |
|---|---|---|
| Case files (landscape cards + Add case drawer) | `/cases` | `app/(app)/cases/page.tsx` |
| Witness directory (+ Add witness drawer) | `/cases/[caseId]` | `app/(app)/cases/[caseId]/page.tsx` |
| Witness profile (+ Add testimony drawer) | `/cases/[caseId]/witnesses/[witnessId]` | `.../witnesses/[witnessId]/page.tsx` |
| Testimony workspace (+ Add testimony drawer) | `/cases/[caseId]/testimonies/[testimonyId]` | `.../testimonies/[testimonyId]/page.tsx` |
| Full testimony analysis | `/cases/[caseId]/testimonies/[testimonyId]/analysis` | `.../testimonies/[testimonyId]/analysis/page.tsx` |
| Full scene specification | `/cases/[caseId]/testimonies/[testimonyId]/scene` | `.../testimonies/[testimonyId]/scene/page.tsx` |
| Combined timeline / discrepancy matrix | `/cases/[caseId]/timeline` | `.../timeline/page.tsx` |
| Witness POV studio | `/cases/[caseId]/testimonies/[testimonyId]/video` | `.../video/page.tsx` |
| Testimony intake (legacy) | `/cases/[caseId]/intake` | redirects to the witness directory |
| Testimonies / POV shortcuts | `.../testimonies`, `.../pov` | redirect to first testimony |

Testimony creation is a single reusable drawer: `components/testimony/AddTestimonyDrawer.tsx`.
It is mounted on the witness directory, witness profile and testimony workspace, and includes
witness selection, transcript entry, sample-fixture fill, browser recording and audio upload.
Witness rows open the witness profile; the profile exposes a "Go to testimonies" action.

## Component patterns

- **Drawers** — right-side sheet, 480px, `#FFFDF9` surface, linen border, overlay
  `rgba(62,39,35,0.35)`, eyebrow + serif title + subtitle, footer with Cancel and primary.
- **Tables** — `surface-container-high` header row, uppercase Inter labels, white rows,
  hover `surface-container-low`, trailing arrow actions.
- **Stepper** — 4 steps (Collect → Refine → Finalise → Generate POV); active step uses
  `primary-fixed` tint and oxblood numeral.
- **Timeline matrix** — witness rows × chronological event blocks; blocks tinted by state
  (finalised = `tertiary-fixed`, draft = `secondary-fixed`, conflict = `primary-fixed`),
  discrepancy detail card with side-by-side excerpts and neutral "accounts differ" copy.
- **POV studio** — oxblood banner ("A perspective, not proof."), schematic viewport,
  scene-plan beats, safeguards callout, 8/4 settings rail with generate/retry.
- **Material Symbols Outlined** for icons via the `.material-symbols-outlined` class.

## Interaction & accessibility

- Every long action shows plain-language status with retry where sensible; processing polls
  while a job is active.
- Operator-only actions are hidden for viewers and enforced by the backend.
- Visible focus ring (`oxblood`, 2px offset), semantic tables, labelled inputs,
  `aria-current` on active nav, drawers use `role="dialog"` + labelled overlay.
- No colour-only signalling; badges pair colour with text/dot.
- Copy uses "described / reported / observed / accounts differ / unverified"; never
  "proven", "verified", "true version" or "credible".

## Implementation notes

- Tailwind v4 with tokens in `@theme`. Prefer token classes over hex.
- Fonts are loaded from Google Fonts at runtime; ESLint font warnings are expected
  (`@next/next/no-page-custom-font`, `google-font-display`).
- The authenticated layout wraps `AppShell` in `<Suspense>` because `usePathname()` is used
  (Next 16 cache components/prerender requirement). Keep this.
- Material-tier tokens are defined even when the raw hex differs slightly from the parchment
  palette; this keeps the Stitch-derived markup intact while unifying the canvas.

## Known limitations

- The backend has no columns for case reference, practice area, witness role/email/phone or
  exhibit metadata. These fields render for fidelity but only supported values persist.
- Timeline block positions are derived from event order, not exact timestamps.
- The POV viewport schematic and optics telemetry are illustrative; the generated MP4 is the
  actual output.
- `/login` is outside the new shell and is a candidate for a future pass; `/` redirects to
  `/login`.
