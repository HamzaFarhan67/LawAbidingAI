# 08 — UI, Roles and Presentation View

## Context

Final pass: make the product feel coherent for courtroom users and enforce read-only access
for non-operators, including a filtered jury presentation mode.

## Requirements

- R1. Roles: `operator` (full) and `viewer` (read-only). Viewer covers judge/lawyer for MVP.
- R2. Backend enforces every capability; frontend hides controls but is never the only guard.
- R3. Presentation view (`/cases/{id}/present`) shows only approved events and
  `presentation_approved` videos; hides processing, review, versions and operator actions.
- R4. Operator can mark a video as presentation-approved (and unmark).
- R5. Consistent shell across screens: sidebar, breadcrumb, case header, collapsible context.
- R6. Loading, empty, error and processing states everywhere; no dead ends.
- R7. Accessible: AA contrast, focus rings, keyboard panels, labels with badges, semantics.
- R8. Copy follows `steering/ui-ux.md`; no "verified"/"truth" language.
- R9. Responsive at 1280×800 (demo) and down to tablet; timeline scrolls horizontally rather
  than collapsing illegibly.
- R10. Global notice that the tool organises accounts and does not determine what happened.

## User stories

- As a judge I can open the case and read the timeline without operator clutter.
- As a jury member I see only approved material, with no way to reach review screens.
- As an operator I can still reach all tools from the sidebar.
- As a user on a smaller screen I can still read event cards.

## Acceptance criteria

- Viewer sidebar lacks Intake, Review and processing actions; direct URL to `/review` shows a
  "Not available for your role" state, and the API returns 403.
- Presentation view drops non-approved videos and proposed events; shows a clear
  "Presentation view" banner.
- Operator can toggle presentation approval; change reflects immediately in presentation view.
- Every badge has text, not colour alone.
- Keyboard: Escape closes the context panel; tab order reaches the timeline and card actions.
- No screen shows raw provider errors or stack traces.
- Long operation screens show progress and a retry/back path.
- Demo run at 1280×800 shows two lanes, a conflict badge and a video without horizontal
  scrolling of the page itself (only the timeline may scroll).

## Technical design

- `core/permissions.py` → `CurrentUser`, `require_operator`, `require_case_role`.
- Frontend `lib/session.ts` reads token, exposes role; `components/layout/Sidebar.tsx` renders
  role-aware nav; `app/(app)/cases/[caseId]/present/page.tsx` uses
  `?presentation=1` API filter.
- `media_assets.presentation_approved` boolean; endpoint
  `PATCH /api/media/{asset_id}/presentation` (operator only).
- Shared `StatusBadge`, `ConflictBadge`, `CertaintyBadge`, `SourceBadge` components mapping
  enum → label + colour + icon.
- `components/feedback/{Skeleton,EmptyState,ErrorState,InlineError,Toast}.tsx`.
- Global `NoticeBar` with the legal/illustrative disclaimer.

## Tasks

1. Permission matrix implementation + tests.
2. Role-aware shell and route guards.
3. Presentation toggle endpoint + UI.
4. Presentation view.
5. Badge/status component system and copy pass.
6. Loading/empty/error states across all screens.
7. Responsive pass on timeline, intake, review.
8. Accessibility pass (focus, labels, contrast, keyboard).
9. Global disclaimer and video labelling audit.
10. Screenshot review at 1280×800 and 1920×1080.

## Out of scope

Full institutional RBAC, judge-specific approval rights, theming, dark mode, i18n,
mobile-native layouts.

## Risks

- Role leakage through cached client state. Mitigation: server components/API re-check;
  never trust a role from the client.
- Presentation view accidentally exposing pending data. Mitigation: server-side filter plus
  a test asserting absence.
