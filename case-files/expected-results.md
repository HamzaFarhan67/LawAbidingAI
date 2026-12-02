# Expected results

The mock providers are deterministic. These are the results the app should show for each
witness when the matching `wedding-*` scenario is selected.

## W001 — Nadia Haddad — `wedding-w1`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification (one question):**

> From where you stood on the terrace, how much of the path down to the jetty could you see?

After answering, the status becomes `ready_for_generation`.

**Analysis highlights**

- Entities: Jonas carrying a drink; an unidentified person shouting by the lake; Nadia on the
  terrace; a drinking glass; the terrace, path and bathing jetty.
- Actions: Nadia goes onto the terrace before 22:30; Jonas comes out with a drink and stands
  at the railing; he goes down the path alone just after 22:30; someone shouts “You
  promised!”; Nadia books a taxi at 22:39; she leaves at 22:55.
- Uncertain: the exact time Jonas went down.
- Unknown: the identity and gender of the shouter; whether anyone came up from the lake.

**Scene spec:** version 1, title “Lövnäs gård terrace and path to the jetty (W001 account)”.

**Events (6):**

1. A guest steps onto the terrace.
2. Jonas comes out and stands at the railing.
3. Jonas goes down the path alone.
4. Someone shouts “You promised!” by the lake.
5. The guest books a taxi (22:39).
6. The guest leaves the wedding (about 22:45–22:55).

## W002 — Linnea Åkesson — `wedding-w2`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification (one question):**

> Did you adjust the camera's clock or time zone before the wedding?

The known answer (“No, I did not change the camera clock. It was still on winter time.”) is
recorded as an explicit clarification response. The unknown answer remains unknown.

**Analysis highlights**

- Entities: Jonas; Mattias with a rose; Sara; a backup camera with its own timestamps; the
  barn, bar, cake table and dance floor.
- Actions: Jonas and Mattias at the bar (photo 0611, camera 21:20); the cake announced and
  Sara cutting it alone (photos 0640–0653); Mattias alone at the bar (photo 0662, camera
  21:54); Mattias with a rose (photo 0705, camera 22:05); Sara and Mattias dancing (photo
  0811, camera 22:31).
- Uncertain: whether the camera clock matches the actual time of day.
- Unknown: where Jonas went after the bar.

**Scene spec:** version 1, title “Lövnäs gård barn, bar and cake table (W002 account)”.

**Events (6):**

1. Jonas and Mattias talk at the bar (21:20 camera time).
2. The cake is announced (21:35 camera time).
3. Sara cuts the cake alone (21:38 camera time).
4. Mattias is alone at the bar (21:54 camera time).
5. Mattias raises a toast with a rose on his lapel (22:05 camera time).
6. Sara and Mattias dance on a packed floor (22:31 camera time).

**Important:** camera times are preserved exactly as described. The camera is one hour behind
the actual clock; see [`solution-notes.md`](solution-notes.md).

## W003 — Lovisa Wikström — `wedding-w3`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification (one question):**

> Where were you when you made the phone call to Simon?

The known answer places her in the bridal suite in the main house. The unknown answer is
preserved verbatim.

**Analysis highlights**

- Entities: Lovisa; Jonas; Sara; a box of spare roses with one rose left; the terrace steps,
  barn and bridal suite.
- Actions: argument on the terrace steps after dinner; texts to Moa; the first dance; the
  cake with Jonas absent; the spare roses to the suite around eleven; the call to Simon from
  23:12 to 23:40.
- Uncertain: the exact time the cake was cut (she says about half past ten but was not
  looking at the time).
- Unknown: whether she went down to the lake at any point.

**Scene spec:** version 1, title “Lövnäs gård terrace steps and bridal suite (W003 account)”.

**Events (6):**

1. Lovisa and Jonas argue on the terrace steps.
2. Lovisa texts Moa about Jonas (21:53–21:55).
3. Lovisa goes inside for the first dance.
4. Sara cuts the cake while Lovisa holds the plates (time uncertain).
5. Lovisa carries the spare roses to the bridal suite (around eleven).
6. Lovisa calls Simon from the bridal suite (23:12–23:40).

## W004 — Mattias Holm — `wedding-w4`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification (one question):**

> When the cake was cut, where on the dance floor were you standing?

The known answer places him near the bride's cousins at the edge of the dance floor. The
unknown answer is preserved.

**Analysis highlights**

- Entities: Mattias; Jonas; the bride's cousins; Kevin (denied); a buttonhole rose; the bar
  and dance floor.
- Actions: Mattias and Jonas talk at the bar; Mattias says he was on the dance floor at the
  cake; he says he did not go outside; he says the rose stayed on all evening; he says he
  does not know the waiter.
- Uncertain: the exact time the cake was cut.
- Unknown: his location between roughly 22:29 and 22:53.

**Scene spec:** version 1, title “Lövnäs gård bar and dance floor (W004 account)”.

**Events (6):**

1. Mattias and Jonas talk at the bar (21:20 camera time).
2. Mattias is photographed with a rose at the bar (22:05 camera time; `reference_document`).
3. Mattias says he was on the dance floor at the cake.
4. Mattias is photographed dancing (22:31–22:48 camera time; `reference_document`).
5. Mattias says he did not go outside.
6. Mattias says his rose stayed on all evening.

## W005 — Kevin Larsson — `wedding-w5`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification (one question):**

> Where were you standing when you served the gin and tonic at 22:12?

The known answer places him behind the bar on the staff side. The unknown answer is
preserved.

**Analysis highlights**

- Entities: Kevin with staff card 07; Jonas in the water; coffee jugs, empties and the staff
  card; the bar and the bathing jetty.
- Actions: bar work; gin and tonic at 22:12 (from the till); coffee at the cake; empties to
  the bin at about 01:15; sees something pale; goes to the jetty; calls 112 at 01:17.
- Uncertain: his location between roughly 22:35 and 22:45.
- Unknown: whether he knew Jonas; why he swapped shifts.

**Scene spec:** version 1, title “Lövnäs gård bar and bathing jetty (W005 account)”.

**Events (7):**

1. Kevin works behind the bar.
2. Kevin serves a gin and tonic (22:12; `reference_document`).
3. The coffee machine records five brews by Kevin (22:34–22:45; `reference_document`).
4. Kevin takes coffee to the cake table.
5. Kevin carries empties to the bin (about 01:15).
6. Kevin sees something pale in the water.
7. Kevin calls 112 (01:17).

## W006 — Sara Wikström — `wedding-w6`

**Processing:** `transcribed → analysing → awaiting_clarification`

**Clarification (one question):**

> Where did you look for Jonas before you cut the cake?

The known answer is the barn, the toilets and the hall. The unknown answer is preserved.

**Analysis highlights**

- Entities: Sara; Jonas; Mattias; Fredrik; Lovisa and Per; the cake; the barn, toilets and
  hall.
- Actions: Jonas disappears after the bar; Fredrik calls everyone in; Sara searches; she cuts
  the cake with Lovisa and Per; Per gives a speech; Mattias is pale; Mattias dances with her.
- Uncertain/unknown: the exact time; where Jonas went.

**Scene spec:** version 1, title “Lövnäs gård barn and cake table (W006 account)”.

**Events (7):**

1. Jonas disappears after talking to Mattias.
2. Fredrik calls everyone in for the cake.
3. Sara searches for Jonas.
4. Sara cuts the cake with Lovisa and Per beside her.
5. Per gives a short speech.
6. Mattias is pale after the cake.
7. Mattias dances with Sara.

## Cross-witness material

| Aspect | W001 Nadia | W002 Linnea | W003 Lovisa | W004 Mattias | W005 Kevin | W006 Sara |
|---|---|---|---|---|---|---|
| Jonas last seen | Terrace, just after 22:30 | Bar, camera 21:20 (22:20 actual) | Cake absent | Bar, camera 21:20 | Gin and tonic at 22:12 | Bar, then gone |
| Cake | Sara at the cake ~22:45 | Photos 21:35–21:47 camera (22:35–22:47 actual) | Remembers ~22:30; not looking | Says dance floor | Coffee at the cake | Cuts it after searching |
| Rose | Not described | Photo 22:05 camera | Box has one left ~23:00 | Says on all evening | Not described | Not described |
| Location 22:35–22:45 | Terrace | Photographing the cake | Cake, then suite ~23:00 | Says dance floor; alibi photos are later | Behind the bar / coffee machine | Cake |
| “You promised!” | Heard, speaker unknown | No | Texts the same idea at 21:55 | 2010 history | No | No |
| Observation gap | No shouter identity; no one seen coming up | No view of the lake | Says never at the lake | No confirmed location 22:29–22:53 | Not at the jetty earlier | No view after the bar |

## Validation checks

- Every scene attribute shows a source label (Testimony, Clarification answer, Reference
  image, Reference document, AI interpretation) and a certainty label (Explicit,
  Corroborated, AI inference, Uncertain, Unknown).
- Every explicit testimony attribute shows an excerpt in quotation marks.
- Every inferred attribute shows an explanation.
- Unknown answers do not turn into explicit facts.
- Building the scene again without changing anything returns the same version, not a
  duplicate.
- Camera timestamps are preserved as written and are not silently converted to clock times.
- Events whose evidence comes from the photo list, the till or the coffee machine show a
  reference-document source, not the witness's testimony.

## Video expectations

After a scene specification exists, **Generate video** should return `202` and move
`queued → running → succeeded`. The result is a clip of up to 30 seconds (scene-based by default), 1280×720 H.264 MP4 with the
burned-in caption:

> Illustrative visualisation — not actual footage

The asset is linked to the testimony, witness and scene specification version and is labelled
“Illustrative visualisation generated from Witness W00X's account.” The page must expose the
transcript excerpt, clarification answers, reference images and scene specification version
used. Generating again after a new scene version creates a new asset and keeps the earlier
clip retrievable.

## Event extraction expectations

| Witness | Expected events | Notes |
|---|---|---|
| W001 Nadia | 6 | Arrival on the terrace, Jonas at the railing, Jonas down the path, the shout, taxi at 22:39, departure |
| W002 Linnea | 6 | Bar at 21:20, cake 21:35, cake cut 21:38, Mattias alone 21:54, rose 22:05, dancing 22:31 (all camera times) |
| W003 Lovisa | 6 | Argument, texts, first dance, cake, spare roses, call to Simon |
| W004 Mattias | 6 | Bar, photo with rose, dance-floor claim, dancing photos, “did not go outside”, rose claim |
| W005 Kevin | 7 | Bar work, gin and tonic, coffee-machine log, coffee at cake, empties, discovery, 112 call |
| W006 Sara | 7 | Disappearance, cake call, search, cake cut, speech, Mattias pale, dancing |

Expected timeline behaviour:

- Events appear in the witness's described order, not submission order.
- Relative labels are preserved; no clock time is invented.
- Each event card opens a panel with the witness description, excerpt, certainty and source.
- Proposed events show a **Proposed** badge and a preview notice for operators.
- Viewers and the default approved query show no proposed events.
