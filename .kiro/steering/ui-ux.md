# UI / UX Steering

## Feel

A calm, professional case workspace. Neutral surfaces, one restrained accent, generous
spacing, compact cards, no gradients, no decorative animation. It should read as a serious
tool for a courtroom, not an AI demo dashboard.

## Default layout

```text
┌───────────┬──────────────────────────────────────┬──────────────┐
│ Sidebar   │ Main workspace                       │ Context panel│
│ Case      │ Timeline / Witness / Compare tabs    │ (collapsible)│
│ Timeline  │ Shared axis + witness lanes          │ Event detail │
│ Witnesses │ Event cards + conflict markers       │ Sources      │
│ Materials │                                      │ Video        │
│ Review    │                                      │              │
└───────────┴──────────────────────────────────────┴──────────────┘
```

- Sidebar is persistent on desktop, collapsible on narrow screens.
- Context panel appears only on selection and can be closed.
- One primary action per screen.

## Screens

1. **Case dashboard** — title, witness count, processed count, timeline version, pending
   approvals, recent activity. Concise.
2. **Witness intake** — guided: witness → audio/transcript → reference images → submit.
3. **Testimony processing** — stepper with transcript, analysis, questions one at a time,
   image previews, video progress. Witness sees only questions and required inputs.
4. **Timeline workspace** — combined / individual / compare tabs. Combined is default.
5. **Event detail panel** — compact by default: title, time label, witnesses, conflict badge,
   counts for sources and video. Expands to per-witness descriptions and excerpts.
6. **Update approval** — change summary first, then "Review details" disclosure, then
   Approve (primary) / Reject (secondary).
7. **Comparison** — two or more witness columns aligned by event, differences highlighted
   with neutral wording ("describes a push" vs "describes a punch").
8. **Presentation view** — read-only, approved material only, no processing controls,
   no operator affordances, no version admin.

## Timeline rules

- Shared chronological axis; one row per witness lane; events placed in their lane.
- Linked observations across lanes use a subtle connector or a shared group header.
- Event cards are compact: title, time label, witness chips, badges.
- Badges always pair colour with text/icon:
  - blue — "Witness account"
  - green — "Corroborated"
  - amber — "Uncertain" / "Pending review"
  - red — "Conflict"
  - grey — "Not observed" / "Unknown"
- Never rely on colour alone.
- Unanchored events sit in an "Order not established" band, not given fake timestamps.
- No dense all-in-one legal dashboard.

## Copy

- "Illustrative visualisation generated from Witness W001's account."
- "Accounts differ" rather than "Contradiction proven".
- "Case Notes and Observations".
- "AI inference — review" for inferred items.
- "Not observed by this witness" instead of blanks.
- Avoid legal conclusions and technical jargon in the main flow.

## Interaction

- Progressive disclosure: summary → detail → raw source.
- Every long action shows a status with plain language and a retry where sensible.
- Destructive or irreversible actions require confirmation.
- Loading skeletons, empty states with a next step, and inline error text.
- Keyboard: visible focus rings, Escape closes panels, tab order follows reading order.
- Contrast meets WCAG AA; base font ≥ 15px; line length ≤ 75ch.

## Components

Small local primitives in `components/ui`: `Button`, `Card`, `Badge`, `Tabs`, `Dialog`,
`Field`, `Textarea`, `Progress`, `EmptyState`, `Skeleton`, `Toast`.
Domain components: `TimelineLane`, `EventCard`, `ConflictBadge`, `WitnessChip`,
`VideoPlayer`, `SourceLink`, `ApprovalSummary`, `DiffList`.

No React Flow, no chart library, no icon sprawl.
