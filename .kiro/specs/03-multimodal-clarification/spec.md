# 03 — Multimodal Analysis and Clarification

## Context

The transcript plus any reference images are converted into a validated structured scene
representation, and the system asks a small number of scene-focused questions when something
essential for visualisation is missing.

## Requirements

- R1. Upload up to `MAX_IMAGES_PER_TESTIMONY` (default 6) images: JPEG, PNG, WebP; validated
  by magic bytes and size.
- R2. Each image carries a usage role: `environment_reference`, `evidence_reference`,
  `context_reference`. It is never treated as proof of the incident moment.
- R3. Vision analysis returns visible attributes only, each with `source_type=reference_image`
  and `certainty`, plus `interpretations[]` separated from `visible[]`.
- R4. Testimony analysis returns people, objects/vehicles, environment, spatial relations,
  actions, temporal references, witness viewpoint and uncertainties, each with source +
  certainty + excerpt.
- R5. Missing/ambiguous visual information is listed explicitly.
- R6. Clarification asks **one question at a time**, max 4, then proceeds.
- R7. Forbidden question topics are rejected by prompt and by a post-validation topic guard.
- R8. Answers are append-only; unknown-type answers preserved verbatim and marked unknown.
- R9. Scene specification is versioned; every attribute keeps source + certainty; unknowns
  stay unknown.
- R10. All AI output is Pydantic-validated; invalid output fails the job, never partial
  writes.

## User stories

- As an operator I can attach scene photographs so the visualisation reflects the location.
- As a witness I am asked at most a few neutral scene questions, one at a time.
- As a witness I can answer "I don't remember" and it stays unknown.
- As an operator I can inspect which details came from testimony, images or AI inference.

## Acceptance criteria

- Uploading 7 images or a `.gif` returns 422; uploading 3 valid images returns 3 assets with
  roles.
- Image analysis result separates `visible` from `interpretations`; no event claims.
- Analysis output missing `source_type` on an attribute is rejected by validation and the job
  fails with a readable message.
- After analysis with a missing departure direction, exactly one question is returned.
- Answering it advances to the next question or completes; the same question is never asked
  twice.
- Answer "I did not see that" is stored with `answer_kind=unknown` and the scene attribute
  remains `unknown`.
- Attempting a forbidden question (fixture variant) is filtered and the job proceeds.
- Scene spec attributes each carry `{value, source_type, certainty, excerpt?}`.
- No attribute with `certainty=explicit` lacks an excerpt from testimony or an answer.

## Technical design

- `schemas/ai.py`: `TestimonyAnalysis`, `SceneEntity`, `SceneAttribute`, `ImageAnalysis`,
  `ClarificationPlan`, `ClarificationQuestion`, `SceneSpecification`.
- `services/testimony_analysis_service.py`, `image_analysis_service.py`,
  `clarification_service.py`, `scene_generation_service.py`.
- Prompt modules under `providers/llm/prompts/` — one file per operation, versioned.
- `certainty` and `source_type` are enums; validators enforce cross-field rules
  (explicit ⇒ excerpt; inferred ⇒ explanation).
- Clarification state stored in `clarification_questions` / `clarification_answers`.
  `GET /clarification` returns `{status, answered_count, current_question}`.
- Scene spec stored in `scene_specifications` with incrementing version and `model_metadata`.
- Topic guard: regex/keyword denylist for motive, truth, guilt, legal meaning; a hit is
  dropped and logged, not shown.

## Tasks

1. AI Pydantic contracts + validators.
2. Prompt files for extraction, image analysis, clarification, scene spec.
3. Mock fixtures for both demo witnesses (including one uncertainty).
4. Image upload endpoint with roles + thumbnails in UI.
5. Analysis endpoint + worker + tests.
6. Clarification endpoints (get/respond/next) + one-at-a-time UI.
7. Scene specification generation + versioning + inspector UI.
8. Tests: validation failures, unknown handling, question cap, topic guard, source coverage.

## Out of scope

Face recognition, object geolocation, OCR of documents, automatic floor-plan extraction,
3D layout solving.

## Risks

- LLM may over-describe. Mitigation: strict "unknown stays unknown" instruction, validators
  requiring excerpts, and a diff review of scene spec vs transcript in tests.
- Vision model may hallucinate objects. Mitigation: separate `visible` / `interpretations`
  and never promote interpretations to testimony facts.
