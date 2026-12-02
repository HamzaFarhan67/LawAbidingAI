# Case files — For Better, For Worse

A fictional, copy-paste test case for LawAbidingAI. The material is adapted from the
murder-mystery game **For Better, For Worse — A Murder Case in Three Envelopes**. All names,
places, companies and documents are fictional.

Read [`source-notes.md`](source-notes.md) before using it in a presentation. The answer key
is in [`solution-notes.md`](solution-notes.md); that file contains spoilers.

## Folder map

```text
case-files/
  README.md                       # this copy-paste guide
  case-overview.md                # story, cast, witnesses, test goals
  expected-results.md             # what each mock scenario returns
  source-notes.md                 # provenance and fictionalisation notice
  solution-notes.md               # SPOILERS: the intended solution and corrected timeline
  witnesses/
    W001/transcript.txt           # Nadia Haddad, guest
    W001/clarification-answers.md
    W001/transcription-audio.wav
    W002/transcript.txt           # Linnea Åkesson, photographer
    W002/clarification-answers.md
    W002/transcription-audio.wav
    W003/transcript.txt           # Lovisa Wikström, bride's sister
    W003/clarification-answers.md
    W003/transcription-audio.wav
    W004/transcript.txt           # Mattias Holm, best man
    W004/clarification-answers.md
    W004/transcription-audio.wav
    W005/transcript.txt           # Kevin Larsson, waiter
    W005/clarification-answers.md
    W005/transcription-audio.wav
    W006/transcript.txt           # Sara Wikström, bride
    W006/clarification-answers.md
    W006/transcription-audio.wav
  reference-images/
    site-plan.png                 # Lövnäs gård layout
    barn-interior.png             # bar, dance floor and cake table
    terrace-path.png              # terrace, path and jetty
    bridal-suite.png              # main house and bridal suite
```

## Scenario mapping

The mock providers return deterministic fixtures. The intake screen has a **Demo fixture
scenario** selector set to **Auto** by default. Auto picks the `wedding-*` fixtures when the
case title contains **For Better**, **Wedding**, **Wikström/Wikstrom**, **Lövnäs/Lovnas** or
**Vallby**. Otherwise it falls back to the old shop demo, so choose the scenario explicitly
from the dropdown.

| Witness | Display name | Auto scenario |
|---|---|---|
| W001 | Nadia Haddad | `wedding-w1` |
| W002 | Linnea Åkesson | `wedding-w2` |
| W003 | Lovisa Wikström | `wedding-w3` |
| W004 | Mattias Holm | `wedding-w4` |
| W005 | Kevin Larsson | `wedding-w5` |
| W006 | Sara Wikström | `wedding-w6` |

## Before you start

1. Seed the database and start the backend and frontend (see the root `README.md`).
2. Sign in as `operator@example.com` / `operator123`.
3. Add the six witnesses in the order below. Identifiers are assigned automatically, so
   W001 must be added first, then W002, and so on.
4. The transcripts in `witnesses/` are already written to match the mock fixtures. If you
   edit a transcript, the mock analysis will not change — the fixtures are fixed.

## Step 1 — Create the case

Open **Cases**, choose **New case**.

**Case title** (the word “Wedding” keeps the Auto mapping working):

```text
For Better, For Worse — The Wikström Wedding
```

**Description:**

```text
Fictional murder case from the game For Better, For Worse. The groom, Jonas Lind, was found
drowned by the jetty at Lövnäs gård on the night of the wedding. The bride's sister, Lovisa
Wikström, is remanded in custody and says she is innocent. The lawyer Helena Brandt asks for
a review of the police investigation. All names, places and documents are fictional. Used to
test multi-witness accounts, a camera-clock conflict, observation gaps and source-linked
scene specifications.
```

## Step 2 — Add the witnesses

Use these display names in this exact order:

```text
Nadia Haddad
Linnea Åkesson
Lovisa Wikström
Mattias Holm
Kevin Larsson
Sara Wikström
```

## Step 3 — Process each witness

For each witness:

1. On the case page choose **Start intake** for that witness.
2. Leave **Demo fixture scenario** on **Auto**. It should show the matching `wedding-wN`
   scenario; if it does not, select it explicitly from the dropdown.
3. Open the witness's `transcript.txt` and paste the whole file into **Transcript**.
4. Submit. (Optionally attach the matching `transcription-audio.wav` as well. For an
   audio-only test, attach the audio and leave the transcript empty; then choose
   **Transcribe recording** on the testimony page.)
5. Choose **Analyse testimony**.
6. Answer the single clarification question. Use the known answer below for the main run,
   or the unknown answer to test unknown handling. Both are in the witness's
   `clarification-answers.md`.
7. Choose **Build scene**.
8. Optionally upload reference images (Step 4).
9. Choose **Extract events**, then **Open timeline**.
10. Choose **Open video** and **Generate video** if you want the illustrative clip.

### Clarification questions and answers

| Witness | Question | Expected events |
|---|---|---|
| W001 | From where you stood on the terrace, how much of the path down to the jetty could you see? | 6 |
| W002 | Did you adjust the camera's clock or time zone before the wedding? | 6 |
| W003 | Where were you when you made the phone call to Simon? | 6 |
| W004 | When the cake was cut, where on the dance floor were you standing? | 6 |
| W005 | Where were you standing when you served the gin and tonic at 22:12? | 7 |
| W006 | Where did you look for Jonas before you cut the cake? | 7 |

**Known answers** (copy one at a time):

```text
I could see the lit path down to the jetty, but the shore path along the water was hidden by the bank.
```

```text
No, I did not change the camera clock. It was still on winter time.
```

```text
I was sitting on the bed in the bridal suite in the main house.
```

```text
I was near the bride's cousins at the edge of the dance floor.
```

```text
I was behind the bar in the barn, on the staff side.
```

```text
Inside the barn, in the toilets and in the hall.
```

**Unknown answers** (same order, to test unknown preservation):

```text
I could not see the path clearly from where I stood.
```

```text
I do not remember.
```

```text
I prefer not to answer.
```

```text
I do not remember.
```

```text
I am not sure.
```

```text
I do not remember.
```

## Step 4 — Reference images (optional)

Upload the generated diagrams on any testimony with these usage roles:

| File | Role |
|---|---|
| `reference-images/site-plan.png` | context reference |
| `reference-images/barn-interior.png` | environment reference |
| `reference-images/terrace-path.png` | environment reference |
| `reference-images/bridal-suite.png` | environment reference |

The image analysis is illustrative and context-only. A reference image is never treated as
proof of the incident.

## Step 5 — Generate the illustrative videos

For any witness with a scene specification:

1. Choose **Open video**.
2. Choose **Generate video**.
3. The clip should be up to 30 seconds (auto by default), 1280×720, H.264, with the burned-in caption
   “Illustrative visualisation — not actual footage”.
4. If reference images were uploaded, the clip uses up to the first three.
5. Rebuilding the scene after adding an image creates a new scene version and a new clip;
   the earlier clip stays retrievable.

## Step 6 — Open the timeline

For each witness after extraction:

1. Choose **Open timeline**.
2. Switch between **Combined** and **Individual witness**.
3. Select event cards to read each description, excerpt, certainty and source label.
4. Proposed events carry a **Proposed** badge and are operator-only until the approval
   phase is built.
5. The timeline uses the witness's described order and never invents clock times. Relative
   labels such as “After dinner” or “A few minutes later” are kept as written.

## Step 7 — Role test

Sign out and sign in as `viewer@example.com` / `viewer123`. You should be able to read the
case, transcripts, audio, images, analysis, clarification answers, scene specifications and
generated clips. Processing controls are hidden, backend writes return `403`, and the
timeline shows no proposed events.

## What this case exercises

- Six independent witnesses, each with a transcript-only and an audio option.
- One scene-focused clarification per witness, with known and unknown answer paths.
- Versioned scene specifications with source and certainty on every attribute.
- Event extraction with exact, approximate, range, relative and unknown temporal labels.
- External evidence as source material: photo timestamps, a till log and a coffee-machine log.
- The camera-clock conflict: Linnea's camera is exactly one hour behind the actual clock. The
  app preserves the printed camera times; the conflict is material for the future correlation
  phase.
- The cake-time conflict: Lovisa remembers about half past ten; the photographs and the
  running order put the cake at 22:35.
- The rose and clothing material for the future conflict phase: Mattias says his rose stayed
  on all evening; the photo list and the forensic material describe an empty lapel and a
  pin change.
- Observation gaps: Nadia does not see who shouts or anyone come up from the lake; Sara does
  not see Jonas after the bar; Kevin had not been to the jetty earlier.
- The “You promised!” phrase, heard by Nadia but with an unknown speaker, and echoed in
  Lovisa's messages and the 2010 history.

## Important limitations

- The app runs deterministic mock providers. The analysis, clarification, scene and event
  fixtures are selected by the scenario key, not generated from the pasted text. The
  transcripts are written to match the fixtures.
- The mock transcript returned for an audio upload is the scenario transcript, not a real
  transcription of the WAV. The WAVs are synthesized readings, useful for upload, storage,
  playback and the asynchronous job flow.
- Correlation, conflict detection and operator approval are planned phases. This case
  includes the material those phases will use, but the current timeline shows one witness's
  proposed events at a time.
- The app does not decide what happened and does not assess credibility. Use
  [`solution-notes.md`](solution-notes.md) only as a tester's answer key.

## Reset

The seed is idempotent and never deletes records. To run the case again without clearing the
database, create a fresh case with a unique title that still contains “Wedding”, for example:

```text
For Better, For Worse — The Wikström Wedding (run 2)
```
