# For Better, For Worse — the Wikström wedding

## Status

Fictional test case adapted from the murder-mystery game *For Better, For Worse — A Murder
Case in Three Envelopes*. Not a real incident. See [`source-notes.md`](source-notes.md).
Spoilers are in [`solution-notes.md`](solution-notes.md).

## Summary

Jonas Lind, 34, was found drowned by the bathing jetty at Lövnäs gård on the night of his
wedding to Sara Wikström. The forensic pathologist found a blow to the back of the head
consistent with the edge of the jetty, followed by drowning. Jonas's smartwatch places his
death between 22:35 and 22:45.

Sara's sister, Lovisa Wikström, is remanded in custody. The police rely on an argument on the
terrace steps, a text message (“I'm not going to let him get away with this”), a shout of
“You promised!” by the lake, and the fact that Lovisa does not appear in the selected
photographs during the murder window.

The defence lawyer, Helena Brandt, has the police investigation and the law firm's own
material. The case turns on small details: a camera clock, a cake time, a spare buttonhole
rose, a glass, a coffee machine and a sixteen-year-old conviction.

## People

### The numbered people

| No. | Name | Role |
|---|---|---|
| 1 | Lovisa Wikström, 29 | Bride's sister; remanded in custody |
| 2 | Mattias Holm, 34 | Best man; Jonas's friend since childhood |
| 3 | Sara Wikström, 32 | The bride; nurse |
| 4 | Per Wikström, 63 | Father of the bride; lent Jonas money |
| 5 | Kevin Larsson, 27 | Waiter; found Jonas in the water |

The victim is **Jonas Lind, 34**, who ran the property firm Lind Fastighetsutveckling.

### Other people in the documents

| Initials | Name | Role |
|---|---|---|
| KM | Karin Malm | Detective Inspector, interviews |
| ME | Maria Ekström | Public Prosecutor |
| HB | Helena Brandt | Defence lawyer |
| US | Ulla Sjöberg | Forensic pathologist |
| — | Fredrik Lind | Toastmaster, Jonas's cousin |
| — | Jenny Åberg | Waitress, Kevin's colleague |
| NH | Nadia Haddad | Guest, Sara's colleague |
| LÅ | Linnea Åkesson | Wedding photographer |
| TG | Tobias Gustafsson | DJ, “Tobbe G” |
| MB | Moa Berg | Lovisa's friend, texting with her |
| SE | Simon Ek | Lovisa's boyfriend, on the phone with her |
| AH | Anna Holmgren | Operations manager, Sörmlands Catering |
| ML | Marie Larsson | Kevin's mother |

## The six test witnesses

The case has many documents. For LawAbidingAI, six accounts are modelled as witness
testimonies. Each has its own scenario fixture and clarification question.

| ID | Display name | Vantage point | Account highlights | Source documents |
|---|---|---|---|---|
| W001 | Nadia Haddad | Guest on the terrace | Jonas on the terrace just after 22:30; goes down the path alone; hears “You promised!”; taxi at 22:39 | D12 |
| W002 | Linnea Åkesson | Photographer moving through the barn | Camera times for the bar, cake, rose and dancing; camera has no GPS and was never connected | D05, D06, D13, D24 |
| W003 | Lovisa Wikström | Bride's sister | Argument on the steps; texts Moa at 21:53–21:55; remembers the cake at ~22:30; spare roses to the suite; calls Simon 23:12–23:40 | D07 and appendix |
| W004 | Mattias Holm | Best man | At the bar with Jonas; says he was on the dance floor at the cake; says he never went outside; rose on all evening | D08, D05, D13, D24 |
| W005 | Kevin Larsson | Waiter | Bar service; gin and tonic at 22:12; coffee at the cake; finds Jonas at ~01:15 and calls 112 at 01:17 | D11, D16, D22, D26, D27 |
| W006 | Sara Wikström | The bride | Jonas disappears after the bar; searches the barn, toilets and hall; cuts the cake alone; Mattias pale afterwards | D09 |

Documents not modelled as testimonies can still be used as reference material or as material
for the future evidence-linking phase: D01–D04, D10, D14, D15, D17–D21 and D23–D27.

## Expected tensions

These are intentional and must be preserved, not resolved by the app:

- **Camera-clock conflict:** Linnea's camera is exactly one hour behind the actual clock.
  Photo 0098 shows just after three while the camera says 14:01; the first dance is 20:58
  on the camera and 21:58 in the DJ log. The police use the uncorrected photo times.
- **Cake-time conflict:** Lovisa remembers the cake at about half past ten. The photographs
  put the cake at 21:35 camera time, which is 22:35 actual time. Sara says only that it was
  after the first dance.
- **Rose and clothing conflict:** Mattias says his rose stayed on his jacket all evening.
  The photo list shows an empty lapel at 21:54 camera time and a rose with a different pin
  at 22:05; the forensic report links the jetty rose to his jacket fibres and finds lake water
  and algae on his trouser knees.
- **Movement gap:** Mattias has no confirmed location between roughly 22:29 and 22:53 once
  the camera times are corrected. His alibi photographs (0811–0834) are actually later than
  the murder window.
- **Kevin's location gap:** Kevin is placed behind the bar by the coffee-machine log during
  the murder window, but the till shows he served a gin and tonic at 22:12.
- **The shout:** Nadia hears “You promised!” but cannot tell whether the speaker was a man or
  a woman. The same phrase appears in Lovisa's messages and in the 2010 history.
- **Observation gaps:** Nadia does not see who shouted or anyone come up from the lake; Sara
  does not see Jonas after the bar; Kevin had not been to the jetty earlier.
- **Corroboration:** the bar conversation between Jonas and Mattias, the cake without Jonas,
  and the search for Jonas are described by more than one account.

## Testing goals

1. Intake with a pasted transcript and, optionally, uploaded audio.
2. Transcription status, immutable original transcript and correction versions.
3. Analysis that separates explicit, uncertain and unknown attributes.
4. One neutral, scene-focused clarification per witness, with known and unknown paths.
5. Scene specification versioning with source and certainty on every attribute.
6. Reference images used as environment/context, never as proof of the incident.
7. Event extraction with exact, approximate, range, relative and unknown temporal labels.
8. Event counts and source labels that match [`expected-results.md`](expected-results.md).
9. Viewer read-only access with backend-enforced permissions.
10. Prepared material for the future correlation, conflict and approval phases.

## Current implementation vs future phases

The repository currently completes Phases 0–4: intake, transcription, analysis,
clarification, scene specifications, individual video generation and single-witness event
extraction with a combined/individual timeline. Multi-witness correlation, conflict records
and operator approval/versioning are planned (Phases 5–7).

This case therefore tests the implemented pipeline end to end and gives the future phases
real material: a camera clock that must be corrected, a cake-time conflict, a rose/pin
conflict, an alibi that shifts once the clock is corrected, and several observation gaps.
