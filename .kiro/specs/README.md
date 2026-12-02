# Specs Index

Each area has one `spec.md` containing requirements, user stories, acceptance criteria,
technical design and implementation tasks. This keeps a hackathon-sized project navigable;
when a phase starts, the relevant spec is expanded in place if needed.

| # | Spec | Phase | MVP? |
|---|---|---|---|
| 01 | [Foundation: auth, cases, witnesses, testimony records, media](01-foundation/spec.md) | 1 | yes |
| 02 | [Testimony intake and processing](02-testimony-intake-processing/spec.md) | 2 | yes |
| 03 | [Multimodal analysis and clarification](03-multimodal-clarification/spec.md) | 2 | yes |
| 04 | [Individual video generation](04-video-generation/spec.md) | 3 | yes |
| 05 | [Event extraction and correlation](05-event-extraction-correlation/requirements.md) | 4–5 | yes |
| 06 | [Chronological timeline](06-chronological-timeline/spec.md) | 4–5 | **core** |
| 07 | [Operator approval and versioning](07-approval-versioning/requirements.md) | 6 | yes |
| 08 | [UI, roles and presentation view](08-ui-roles-presentation/spec.md) | 7 | yes |

## Phase plan (revised for hackathon time)

| Phase | Scope | Exit gate |
|---|---|---|
| 0 | Repo, git, licence, env, README, `.kiro`, backend/frontend scaffolds | App boots, both builds pass, `.kiro` tracked |
| 1 | Auth, cases, witnesses, testimonies, media storage, layout | Operator can create a case, add witnesses, upload audio |
| 2 | Transcription, analysis, images, clarification, scene spec | One testimony becomes validated structured scene data |
| 3 | Video generation (mock ffmpeg storyboard), playback | Witness account produces a labelled MP4 |
| 4 | Event extraction, single-witness timeline | One witness's events render chronologically with sources |
| 5 | Correlation, conflicts, comparison | Second witness links, conflicts, corroborations visible |
| 6 | Proposed updates, approve/reject, versions, audit | V1→V2 history; approved timeline only changes on approval |
| 7 | Polish, roles, presentation view, error states | Jury view filtered; viewer read-only enforced |
| 8 | Tests, demo seed, deploy, README/demo script | Demo smoke passes offline; submission checklist complete |

**MVP cut line:** end of Phase 6. Phases 7–8 are required for submission quality but must not
delay a working end-to-end path.

## Decisions requiring operator approval

1. **SQLite fallback for local development** alongside PostgreSQL for deployment.
2. **Local disk storage by default** with an S3-compatible adapter for deployment.
3. **No Redis/Celery** — DB-backed jobs + FastAPI background tasks.
4. **No React Flow** — CSS-grid timeline lanes.
5. **Mock video provider renders a real MP4 via FFmpeg** (image/storyboard montage). No paid
   video API in the MVP.
6. **Approval via `approval_status` on graph rows** rather than a separate staging database.
7. **JWT + seeded demo users**; operator and read-only viewer only.
8. **Mock-first AI**; live LLM/vision adapters optional and config-gated, no hardcoded model IDs.
9. **Demo scenario seeding** endpoint/button for a reliable three-minute recording.

## Traceability

`docs/PROJECT_SPEC.md` §19 defines phases 1–8; this index maps them to implementation slices.
Acceptance criteria in `docs/PROJECT_SPEC.md` §20 are distributed across specs 01–08 and verified
by the smoke script in `steering/testing.md`.
