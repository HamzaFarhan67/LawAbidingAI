# Expected results

The mock providers are deterministic. These are the results the app should show for each
witness when the matching scenario is selected (`gallery-w1`, `gallery-w2`, `gallery-w3`).

## W001 — `gallery-w1`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification:** one question.

> In which direction did the men leave the gallery?

After answering, status becomes `ready_for_generation`.

**Analysis highlights**

- Entities: two men in dark jackets, a front desk guard, the staff entrance and front desk.
- Actions: men arrive; one claims police; guard opens door; guard escorted to back office;
  wrists taped; movement through galleries for about twenty minutes.
- Uncertain: duration (“maybe twenty minutes”).
- Unknown: departure direction and vehicle.

**Scene spec:** version 1, title “Riverside Gallery staff entrance (W001 account)”. The
departure direction stays unknown unless answered. Known answers appear under
“From clarification answers” with `source_type = clarification_response` and
`certainty = explicit`. Unknown answers appear with `certainty = unknown`.

## W002 — `gallery-w2`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification:** one question.

> What type of vehicle did you see outside?

**Analysis highlights**

- Entities: two men in dark police-style uniforms and caps, one with a radio; a guard; the
  east gallery and loading door.
- Actions: voices heard; men enter with the first guard; one stays with the witness; radio
  used; hands tied; vehicle leaves toward the river.
- Uncertain: vehicle type (“I think it was a light-coloured van”).
- Unknown: exact vehicle colour and model.

**Scene spec:** version 1, title “Riverside Gallery east gallery (W002 account)”.

## W003 — `gallery-w3`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification:** one question.

> Did you see anyone else in or near the car?

**Analysis highlights**

- Entities: two men in dark clothes, a flat object (frame or board), a dark car, the street
  outside the side entrance.
- Actions: men leave by the side door; carry the object; load it into the car; drive toward
  the main road.
- Uncertain: possible third person (“There may have been…”).
- Unknown: faces.

**Scene spec:** version 1, title “Riverside Gallery side entrance from the street (W003
account)”.

## Validation checks

- Every scene attribute should show a source label (Testimony, Clarification answer,
  Reference image, AI interpretation) and a certainty label (Explicit, Corroborated, AI
  inference, Uncertain, Unknown).
- Every explicit attribute should show an excerpt in quotation marks.
- Every inferred attribute should show an explanation.
- Unknown answers should not turn into explicit facts.
- Building the scene again without changing anything should return the same version, not a
  duplicate.

## Video expectations

After a scene specification exists, **Generate video** should return `202` and move
`queued → running → succeeded`. The result is a 6–10 second 1280×720 H.264 MP4 with a
burned-in caption:

> Illustrative visualisation — not actual footage

The generated asset is linked to the testimony, witness and scene specification version and
is labelled “Illustrative visualisation generated from Witness W00X’s account.” The page
must also expose the transcript excerpt, clarification answers, reference images and scene
specification version used. Generating again after a new scene specification version creates
a new asset and keeps the earlier clip retrievable.

## Event extraction expectations

After **Extract events**, each testimony should show proposed timeline events with an
excerpt and certainty:

| Witness | Expected events | Notes |
|---|---|---|
| Gallery W001 | 6 | arrival, police claim, escort, restraint, movement through galleries, call to police |
| Gallery W002 | 6 | voices, entry, one man stays, radio, hands tied, vehicle toward river |
| Gallery W003 | 4 | side door, carrying object, loading car, drive toward main road |
| Shop W001 | 5 | car, man exits, argument, hit, runs north |
| Shop W002 | 4 | car arrives, shouting, push, departure east |

Expected timeline behaviour:

- Events appear in the witness's described order, not submission order.
- Relative labels are preserved; no clock time is invented.
- Each event card opens a panel with the witness description, excerpt, certainty and source.
- Proposed events show a **Proposed** badge and preview notice for operators.
- Viewers and the default approved query show no proposed events.

## Cross-witness material for later phases

| Aspect | W001 | W002 | W003 |
|---|---|---|---|
| People | Two men | Two men | Two men, possible third |
| Clothing | Dark jackets | Dark police-style uniforms and caps | Dark clothes |
| Vehicle | Unknown | Light-coloured van (uncertain) | Dark car |
| Direction | Unknown | Toward the river | Toward the main road |
| Object | Not described | Not described | Flat frame or board |
| Restraint | Wrists taped | Hands tied | Not observed |
| Departure | Not observed | Heard vehicle leave | Saw car leave |
