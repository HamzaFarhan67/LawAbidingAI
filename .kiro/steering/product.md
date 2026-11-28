# Product Steering

## What this is

An AI-assisted case visualisation platform for courtroom participants. Independent witness
testimonies are transcribed, analysed, clarified for scene detail, turned into
witness-specific illustrative videos, and organised into one shared, versioned,
chronological case timeline.

The **central product is the multi-witness timeline**. Transcription, analysis,
clarification and video generation are processes that populate it — not the headline feature.

## Users

| Role | Primary need |
|---|---|
| Case operator | Run intake, process testimonies, review and approve timeline changes |
| Judge | Read the approved timeline, conflicts, sources and versions |
| Lawyer | Compare accounts, inspect sources and excerpts |
| Jury | Read a presentation-approved subset only |

Prototype implements **operator** and **read-only viewer**. Viewer covers judge/lawyer for
the MVP; the jury presentation view is a filtered read-only mode.

## The product's job

Organise, visualise and present what was supplied. Never decide what actually happened.

## Non-negotiable invariants

1. Original audio is immutable and always retrievable.
2. Original transcripts are preserved. Corrections are appended, never overwritten.
3. Every observation keeps its testimony and a source excerpt.
4. Every scene attribute keeps a source type and a certainty label.
5. The AI never merges conflicting accounts into one "correct" event.
6. The AI never rates witness credibility, guilt or honesty.
7. Nothing enters the approved timeline without explicit operator approval.
8. Rejected updates and previous versions remain inspectable.
9. Generated video is labelled as an illustrative visualisation of one witness's account.
10. No section is ever called "Verified Facts" or "Definitely True".

## Expected vocabulary

Use: "described", "reported", "observed", "accounts differ", "not observed",
"unconfirmed", "AI inference", "illustrative visualisation", "Case Notes and Observations".

Avoid: "proven", "verified", "true version", "the real sequence", "credible",
"lying", "reconstruction of the incident".

## Demo scenario (MVP acceptance)

A fictional incident outside a convenience shop, at least two witnesses:

- **W001** — car approaches, one person exits, argument with a second person, a punch,
  the first person leaves on foot. Approves update V1.
- **W002** — same incident from across the street; corroborates the car and argument,
  reports the act as a **push**, and puts the departure in a different direction.
  Produces a conflict, a corroboration and a second video. Operator approves V2.

The final demo must be runnable end-to-end without paid network calls.

## Success criteria

- Combined timeline shows separate witness lanes, source-linked cards and a conflict marker.
- Individual witness view shows transcript, clarification answers, reference images and video.
- Comparison view aligns shared events without declaring a winner.
- Update approval screen shows a human-readable change summary and produces a new version.
- History shows V1 and V2 and what changed.
- The jury view exposes only presentation-approved material.

## Out of scope for MVP

3D reconstruction, real-time collaboration, institutional SSO, automated evidence
admissibility, speaker diarisation, legal research tools, mobile apps.
