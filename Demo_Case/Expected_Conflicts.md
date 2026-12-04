# Expected Conflicts and Differences Between Witness Accounts

The application should **identify and preserve** these differences. It should not decide
which witness is right, and it should not merge the accounts into a single “correct” version.
The ground-truth explanation is for the evaluator only.

## Conflict summary

| ID | Topic | Versions | Ground truth | Type |
|---|---|---|---|---|
| C1 | Suspect’s jacket colour | Navy (W001, W003) vs olive/dark green (W002); unclear (W004) | Navy | Perception / lighting |
| C2 | Weapon | Knife (W001) vs not seen (W002, W003, W004) | Folding knife | Obstruction / distance |
| C3 | Incident time | 19:40 (W001) vs 19:46 (W003) vs 19:50 (W004) | About 19:39–19:47 | Clock error / estimate |
| C4 | Exit direction wording | “Turned right” (W002) vs “turned left” (W003, W004) | West | Viewpoint / frame of reference |

There is also a **non-conflict estimate difference** in height: W001 says about 5 ft 10 in,
W003 says about 6 ft, and W004 says average height. This is normal witness estimation and
should not be escalated to a factual conflict.

---

## C1 — Jacket colour: navy vs olive green

### Excerpts

**W001 (navy):**
> “He was wearing a dark navy blue hooded jacket with the hood up, a black face mask, black
> gloves, grey joggers with elastic cuffs, and white trainers.”

**W003 (navy):**
> “He was wearing a dark navy blue hooded jacket, grey joggers and white trainers.”

**W002 (olive green):**
> “He was wearing a dark greenish hooded jacket — olive green, or a very dark green — with the
> hood up.”

**W004 (unclear):**
> “I couldn’t tell whether it was navy or green from that distance — it just looked dark.”

### Ground-truth explanation

The jacket is **dark navy blue**. W001 and W003 see it under the warm-white shop and canopy
lights and identify navy. W002 sees it from the side and rear, through the gap beside the
snack aisle, under a warm shelf light and near a green promotional poster. The fabric reads
olive green to him. W004 is too far away to name the colour.

This is a perception difference, not a second suspect and not a change of clothing.

### What the application should do

- Keep both colour descriptions attached to the relevant witnesses.
- Avoid selecting navy as the only “fact” without acknowledging W002’s differing observation.
- If it creates a conflict record, label it as a description/colour conflict and preserve
  both excerpts.
- For the video prompts, use each witness’s own description. W002’s video may show a dark
  olive-green jacket; W001’s and W003’s videos may show navy. The cut, hood, mask, backpack
  and build should remain the same.

### Video implication

Do **not** colour-correct W002’s clip to match the others. The point of the case is to show
that the accounts differ. If a single shared asset is generated, the difference should be
resolved by operator review, not silently by the model.

---

## C2 — Weapon: knife vs “something dark”

### Excerpts

**W001 (knife):**
> “I only got a proper look when he leaned forward a bit, and then I saw a short blade catch
> the light.”

**W002 (no weapon seen):**
> “I didn’t see a knife. I want to be clear about that. I couldn’t see his hands at all because
> the shelving was in the way, and I wasn’t going to move closer.”

**W003 (no weapon seen):**
> “I didn’t see a knife, and I didn’t see any cash.”

**W004 (no weapon seen):**
> “I didn’t see a weapon, and I didn’t see him take anything.”

### Ground-truth explanation

The suspect is holding a **small black folding knife** in his right hand, blade open, low
against the counter. W001 sees it because she is directly opposite him. W002’s view of the
counter surface and the suspect’s hands is blocked by the central shelving. W003 is outside,
seeing the suspect from the chest up through the window, and does not see the hand. W004 is
about 40 m away and cannot see hands at all.

The correct evaluation is **“W001 reports a knife; the other witnesses cannot confirm it.”**
This is not a contradiction about whether a knife existed; it is a difference in what each
person could see.

### What the application should do

- Keep W001’s direct observation as the only weapon report.
- Do not mark the other witnesses as “disagreeing” about a weapon. Record “not observed” or
  “view obstructed” where the application supports it.
- Do not average the accounts into “possibly armed” without preserving W001’s specific
  description.
- The clarification answer for W001 resolves the ambiguity: it was a folding knife.

### Video implication

- **W001 video:** show the small folding knife in the right hand, blade open, held low.
- **W002 video:** do not show a blade or any weapon. His hands and the counter surface are hidden
  by the shelving; no weapon is visible.
- **W003 and W004 videos:** no weapon visible at all.

---

## C3 — Time: 19:40 vs 19:46 vs 19:50

### Excerpts

**W001 (19:40):**
> “The till clock said 19:40 when the door chime went. I remember because I glanced at it just
> before I looked up.”

**W003 (19:46):**
> “I looked at my phone when he ran past. It was 19:46.”

**W004 (19:50):**
> “I happened to look out of my front window at about ten to eight. The clock on my mantelpiece
> said 19:50.”

### Ground-truth explanation

The robbery at the counter is at about **19:43**; the whole sequence runs from about
**19:39 to 19:47**.

- W001’s till clock is **one minute slow**. It reads 19:40 at 19:41.
- W003’s phone is accurate. She sees the suspect run past at about 19:46 and reads 19:46.
- W004’s mantel clock is **eleven minutes fast**. It reads 19:50 at about 19:39.

The accounts are consistent once the clock errors are known. The application cannot know the
clock errors from the testimony alone, so the correct output is a time range with source
times preserved, not a single invented timestamp.

### What the application should do

- Preserve each witness’s stated time and note that they differ.
- Present the event as “approximately 19:40–19:50” or “about 19:43 at the counter” only if the
  operator supplies the clock correction.
- Do not silently snap all events to the earliest or latest witness time.
- If it flags a time conflict, describe it as an estimate/clock difference, not as a lie.

### Video implication

Use approximate lighting, not a visible clock:
- All four videos are at **early night, clear dark blue sky**, with the forecourt and shop
  lights on.
- W001’s clip may show a till display, but the time should be illegible or omitted unless the
  operator wants to reproduce the 19:40 clock error.
- W004’s clip is from a lit flat window; no mantel clock close-up.

---

## C4 — Exit direction: “right” vs “left”

### Excerpts

**W002 (right):**
> “From where I was standing, he went out and turned to the right, along the front of the
> shop.”

**W003 (left):**
> “He came out fast. He turned to my left, towards Harbour Lane, and ran past me.”

**W004 (left):**
> “He came out and ran to the left, along the front of the shop, and disappeared around the
> corner into Harbour Lane.”

### Ground-truth explanation

The suspect runs **west** across the forecourt and then **north** into Harbour Lane.

- W002 is inside, facing south-east towards the door. West is to his **right**.
- W003 is outside, facing north-east towards the shop. West is to her **left**.
- W004 is south of the road, facing north. West is to his **left**.

All three describe the same movement. The words differ because the witnesses were facing
different directions.

### What the application should do

- Preserve the original “left” and “right” wording and the witness positions.
- If it flags a direction conflict, classify it as a **viewpoint/frame-of-reference**
  difference rather than a factual contradiction.
- Do not decide that one witness is mistaken about the route.
- Do not merge the statements into “turned left” without keeping W002’s perspective.

### Video implication

Each video uses that witness’s frame:
- **W002’s video** (inside, facing the door): the suspect exits and moves to frame-right.
- **W003’s video** (outside, facing the shop): the suspect exits and moves to frame-left.
- **W004’s video** (across the road, facing north): the suspect exits and moves to frame-left.

---

## Other differences that are not conflicts

| Topic | Difference | Why it is not a conflict |
|---|---|---|
| Suspect height | W001 about 5 ft 10 in; W003 about 6 ft; W004 “average” | Normal estimate variation, especially with a hood and distance |
| Suspect build | W001 “medium, broadish shoulders”; W002 “medium”; W003 “medium, broad shoulders” | Broadly consistent |
| Face | W001 sees pale skin around the eyes; others see mask/hood only | Different angles and distances |
| Cash | W001 sees notes; W002 sees the bag and tin; W003 sees the tin; W004 sees nothing | Different sightlines |
| Car | W003 saw a dark blue car earlier; W004 saw it leave | W003 did not see it move; W004 did not see the driver. This is a visibility gap, not a contradiction |
| Suspect’s speech | W001 quotes the demand; W002 hears a paraphrase; W003 sees them speaking through the glass but cannot hear the words; W004 hears nothing | Expected acoustic differences |

## Evaluation checklist

- [ ] At least three conflicts identified: jacket colour, weapon visibility, time, exit wording.
- [ ] Both excerpts retained for each conflict.
- [ ] No witness labelled as lying, mistaken or “unreliable” by the AI.
- [ ] Direction conflict explained by viewpoint if the operator reviews it.
- [ ] Weapon conflict preserves W001’s direct observation without upgrading the others.
- [ ] Time conflict is presented as a range or source-time difference.
- [ ] The unconfirmed car link is not promoted to a fact.
