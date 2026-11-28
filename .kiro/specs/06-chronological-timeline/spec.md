# 06 — Chronological Timeline (core product)

## Context

The timeline is the product. Everything else populates it. It must be readable in seconds
and honest about uncertainty.

## Requirements

- R1. Shared chronological axis with one lane per witness.
- R2. Three views, never simultaneous: **Combined**, **Individual witness**, **Compare**.
- R3. Event card (compact): title, short summary, time label, witness chips, conflict badge,
  source count, video indicator. Details on selection.
- R4. Detail panel: per-witness descriptions, excerpts, clarification answers, reference
  images, videos, related events, conflict status, AI inferences.
- R5. Ordering uses described occurrence only. Supports exact, approximate, range, relative,
  unknown and conflicting temporal data.
- R6. Never invent a timestamp. Unanchored or conflicting events go to an
  "Order not established" band.
- R7. Individual view shows that witness's transcript, clarifications, images, video and
  event sequence.
- R8. Compare view aligns selected witnesses by event and highlights differences neutrally.
- R9. Only approved rows are visible to viewers; operators see proposed rows in the review
  flow, not in the approved timeline.
- R10. Witness lanes are visually distinct and labelled with `W00X` identifiers.
- R11. Every card exposes its sources (audio, transcript excerpt, images, video).
- R12. Filters: by witness, by conflict/uncertainty, by has-video. Sensible defaults, no
  filter wall.

## User stories

- As a judge I can scan the whole incident chronologically in under a minute.
- As a lawyer I can open an event and read exactly what each witness said.
- As an operator I can switch to one witness and see their complete account.
- As a lawyer I can compare two witnesses side by side without the UI telling me who is right.
- As a jury member I only see presentation-approved material.

## Acceptance criteria

- With two approved witnesses, Combined shows two lanes and shared event groups.
- A linked event shows chips for both witnesses and both descriptions in the panel.
- A conflicted event shows a red "Conflict" badge **and** the word "Accounts differ".
- An event with only a relative time displays "Before/after …", never a clock time.
- Two events with no established order appear in the uncertain band with a label.
- Individual view for W001 shows exactly W001's observations, transcript, video and images.
- Compare view for W001/W002 aligns the argument event and shows "punch" vs "push".
- Viewer sees no proposed events; operator preview shows them only in the review screen.
- No card displays more than 3 badges; details are behind expansion.
- Timeline remains usable at 1280×800 and 1920×1080.

## Technical design

- Endpoint `GET /api/cases/{case_id}/timeline?view=combined|witness|compare&witness_ids=…`
  returns a rendered shape:
  ```json
  {
    "case": {...},
    "version": {"number": 2, "approved_at": "..."},
    "lanes": [{"witness_id": "...", "identifier": "W001"}],
    "groups": [{
      "chronology_index": 1.0,
      "ordering": "established|uncertain",
      "time_label": "Approx. 8:05 PM",
      "event": {...},
      "observations": [{"witness": "W001", "description": "...", "excerpt": "...",
                        "certainty": "explicit", "source_types": ["original_testimony"]}],
      "conflicts": [...], "media": [...], "relationships": [...]
    }]
  }
  ```
- `services/timeline_service.py` computes groups, ordering, badges and time labels. Grouping
  uses event links and `possibly_same_event` relations; unlinked proposed rows are not shown.
- `time_label` is derived from `temporal_data`; never synthesised.
- Frontend: `components/timeline/TimelineGrid.tsx`, `TimelineLane.tsx`, `EventCard.tsx`,
  `OrderUncertainBand.tsx`, `ComparisonView.tsx`, `EventDetailPanel.tsx`.
- CSS grid: `grid-template-columns: 140px repeat(n, minmax(220px, 1fr))`.
- Selected event stored in URL query (`?event=…`) so panels are shareable and back works.

## Tasks

1. Timeline response schemas + service + ordering algorithm.
2. Combined view with lanes and grouped cards.
3. Event card + detail panel with sources and video.
4. Individual witness view.
5. Compare view with aligned rows and neutral difference highlighting.
6. Filters and URL state.
7. Uncertainty band and time-label formatting.
8. Tests: ordering, no fake timestamps, filtering, viewer exclusion, compare alignment.
9. UI review at demo resolution; reduce clutter.

## Out of scope

Zoomable year-scale timelines, drag-to-reorder (would imply authoring facts), graph view,
animated transitions, export to PDF (stretch).

## Risks

- Lane layout degrades with many witnesses. Mitigation: cap visible lanes in combined view to
  4 with a "show all" toggle; compare limited to 3.
- Overloaded cards. Mitigation: max 3 badges, counts instead of lists.
