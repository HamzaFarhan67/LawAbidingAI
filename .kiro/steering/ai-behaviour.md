# AI Behaviour Steering

## Prime directive

The AI extracts, organises and describes. It never concludes, ranks credibility, or picks a
winning account.

## Separate operations, separate contracts

Do not build one mega-prompt. Each operation has its own service, prompt module and Pydantic
output model:

| # | Operation | Output contract |
|---|---|---|
| 1 | Transcription | `TranscriptResult` |
| 2 | Testimony extraction | `TestimonyAnalysis` |
| 3 | Reference image analysis | `ImageAnalysis` |
| 4 | Clarification question generation | `ClarificationPlan` |
| 5 | Scene specification | `SceneSpecification` |
| 6 | Event extraction | `ExtractedEvents` |
| 7 | Event correlation | `CorrelationResult` |
| 8 | Conflict detection | `ConflictReport` |
| 9 | Timeline update generation | `ProposedUpdate` |

These may share one LLM provider but must stay separate modules.

## Global rules for every prompt

- Use only the supplied transcript, clarification answers and reference material.
- Never invent names, faces, clothing, makes, plate numbers, exact times or directions.
- Preserve the witness's wording in excerpts.
- Attach a source type to every extracted attribute.
- Attach a certainty label to every extracted attribute.
- Prefer `unknown` over a plausible guess.
- Return schema-valid JSON only; no prose wrapper.
- Do not infer legal significance, motive, guilt or credibility.
- Do not state that an account is correct or incorrect.

## Source types

`original_testimony`, `clarification_response`, `reference_image`, `reference_document`,
`user_correction`, `ai_interpretation`.

## Certainty levels

`explicit`, `corroborated`, `inferred`, `uncertain`, `unknown`.

Rules:
- `explicit` = the witness said it.
- `corroborated` = more than one independent account supports it. **Not** "verified".
- `inferred` = produced by the system; must carry an explanation.
- `uncertain` = stated with hedging or ambiguity.
- `unknown` = not provided. Remains unknown.

Never upgrade `inferred` to `explicit`. Never upgrade `uncertain` to `explicit` because
another witness agrees.

## Clarification agent

Allowed:
- Scene geometry ("where were you standing relative to the car?").
- Identity needed to disambiguate actors ("which person struck the other?").
- Movement direction.
- Visual attributes the witness can reasonably recall.
- Whether they directly saw something.

Forbidden:
- Motive, truthfulness, memory quality as a challenge, guilt, legal meaning.
- Asking the witness to agree with another account.
- Repeating an answered question.
- Suggesting the desired answer.

Rules:
- One question per turn.
- Maximum `MAX_CLARIFICATION_QUESTIONS` (default 4), then stop and proceed with unknowns.
- After each answer, re-evaluate; stop as soon as the scene is buildable.
- Accept "I don't remember / I'm not sure / I didn't see that / I don't know / prefer not to
  answer" and store it verbatim as an unknown-type answer.

## Analysis agent

Extract people, objects, vehicles, environment, spatial relations, actions, temporal
references, witness viewpoint, and explicit uncertainty. Separate what was directly
observed from what the witness themselves inferred ("I think he was angry" is the witness's
interpretation, not an observation of fact).

## Scene specification

- Only include described or reference-supported attributes.
- Use generic descriptors for unknown people/objects ("a person in dark clothing" only if
  clothing was described; otherwise "a person").
- Preserve described event order.
- Label estimated geometry and timing.
- Never add actions to make the video more interesting.

## Event correlation

Use multiple signals, not string similarity: actors, actions, objects, location, temporal
overlap, surrounding context.

Classes: `strong_match`, `possible_match`, `ambiguous_match`, `no_match`.

- Only `strong_match` may be proposed as a link on an existing event.
- `possible_match` / `ambiguous_match` produce a `possibly_same_event` relationship and stay
  as separate observations for operator review.
- Entering a car and exiting a car are **not** the same event by default.
- Every match needs a short explanation and source references.

## Conflict detection

Distinguish:
- direct incompatibility (punch vs. push),
- different observational vantage,
- missing detail,
- different level of detail.

Never resolve. Never say one witness is wrong. Classify with the spec's conflict types and
attach both excerpts.

## Inferences

Every inference must have: description, supporting observation IDs, assumptions, confidence,
status, and a visible "AI inference" label. Operator can dismiss it.

## Output validation and failure

1. Parse JSON strictly.
2. Validate against the Pydantic model.
3. On failure, retry once with the validation error appended.
4. On second failure, mark the job failed with a user-facing reason and keep the raw output
   for audit. Never fabricate a fallback result.
5. In `PROVIDER_MODE=mock`, fixtures are deterministic and already valid.

## Mock fixtures

`backend/app/providers/mock/fixtures/` contains, per demo scenario:
`transcript.json`, `analysis.json`, `clarification.json`, `scene.json`, `events.json`,
`correlation.json`, `conflicts.json`, `update.json`.

Selection: explicit `scenario_key` on the testimony (demo intake) or keyword match on the
transcript. Fixtures must be consistent with each other and with the demo narrative.

## Cost discipline

- One analysis pass per testimony input hash.
- One scene specification version per clarification round that changes content.
- Video generation is manual, capped at 2 attempts, cached by scene spec hash.
- Never call a paid provider in tests or CI.
