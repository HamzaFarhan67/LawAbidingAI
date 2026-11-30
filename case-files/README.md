# Case files — Riverside Gallery after-hours theft

A fictional, ready-to-use case for manually testing LawAbidingAI. Everything here is
copy-paste ready. The case is inspired by widely reported details of the 1990 Isabella
Stewart Gardner Museum theft, with all names, places and details changed.

Read [`source-notes.md`](source-notes.md) before using it in any presentation.

## Folder map

```text
case-files/
  README.md                    # this quick-start and copy-paste sheet
  case-overview.md             # narrative, witnesses, test goals
  expected-results.md          # what the mock providers should return
  source-notes.md              # inspiration and fictionalisation notice
  witnesses/
    W001/transcript.txt        # front desk guard
    W001/transcription-audio.wav
    W001/clarification-answers.md
    W002/transcript.txt        # east gallery guard
    W002/transcription-audio.wav
    W002/clarification-answers.md
    W003/transcript.txt        # passerby
    W003/transcription-audio.wav
    W003/clarification-answers.md
  reference-images/
    gallery-front.png          # environment reference
    side-entrance.png          # environment reference
    street-layout.png          # context reference
```

## Scenario mapping

The app's mock providers select fixtures from a scenario key. The intake screen now has a
**Demo fixture scenario** selector set to **Auto** by default. Auto chooses `gallery-*`
fixtures when the case title contains "Gallery" or "Riverside", and `shop-*` otherwise.

| Witness | Display name | Auto scenario |
|---|---|---|
| W001 | Front desk guard | `gallery-w1` |
| W002 | East gallery guard | `gallery-w2` |
| W003 | Passerby | `gallery-w3` |

If you rename the case so it no longer contains "Gallery" or "Riverside", choose the
scenario explicitly in the intake form.

## Step 1 — Create the case

Sign in as `operator@example.com` / `operator123`, open **Cases**, choose **New case**.

**Case title** (keep the word "Gallery" so Auto mapping works):

```text
Riverside Gallery - After-Hours Theft
```

**Description:**

```text
Fictional case inspired by widely reported details of the 1990 Isabella Stewart Gardner
Museum theft. All names, locations, artworks and details are fictional. Used to test
multi-witness accounts, corroboration, conflicts and source-linked scene specifications.
```

## Step 2 — Add the witnesses in this order

Open the case and add three witnesses with these display names. Identifiers are assigned
automatically, so add W001 first, then W002, then W003.

```text
Front desk guard
```

```text
East gallery guard
```

```text
Passerby
```

## Step 3 — W001 (front desk guard)

### Option A: transcript-only

Choose **Start intake** on `W001`, paste this into **Transcript**, and submit:

```text
I was working the front desk at the Riverside Gallery just after closing. Two men came to the staff entrance wearing dark jackets. One of them said he was with the police and asked to be let in. I opened the door. They walked me to the back office and told me to lie on the floor. One of them tied my wrists with tape. I heard them moving through the galleries for maybe twenty minutes. When I got free I called the police. I did not see which way they left or what vehicle they used.
```

### Option B: audio-only

Leave the transcript empty, attach
[`witnesses/W001/transcription-audio.wav`](witnesses/W001/transcription-audio.wav) in
**Audio recording**, and submit. On the testimony page choose **Transcribe recording**.

### Then

1. Choose **Analyse testimony**.
2. One question appears: *In which direction did the men leave the gallery?*
3. Answer with:

```text
They left through the staff entrance and turned toward the river.
```

4. Choose **Build scene**.
5. Upload the reference images (optional) with these roles:
   - `gallery-front.png` → environment reference
   - `side-entrance.png` → environment reference
   - `street-layout.png` → context reference

To test unknown handling instead, answer the question with:

```text
I did not see that.
```

## Step 4 — W002 (east gallery guard)

Create the intake for `W002` and paste:

```text
I was checking the east gallery when I heard voices near the staff entrance. I saw two men come in with one of our guards. They were wearing dark police-style uniforms and caps. One stayed with me while the other took the first guard away. The man watching me had a radio and kept speaking into it. After a while he tied my hands and left me near the loading door. I heard a vehicle start outside and drive away toward the river. I think it was a light-coloured van, but I am not sure.
```

Or upload [`witnesses/W002/transcription-audio.wav`](witnesses/W002/transcription-audio.wav).

After analysis, answer the vehicle question:

```text
It looked like a light-coloured panel van.
```

Alternative unknown answer:

```text
I am not sure.
```

Then build the scene specification.

## Step 5 — W003 (passerby)

Create the intake for `W003` and paste:

```text
I was walking past the gallery just after nine when I saw two men in dark clothes come out of the side door. They were carrying something flat between them, maybe a frame or a board. They put it in the back of a dark car and drove off quickly towards the main road. I did not see their faces. There may have been a third person waiting in the car, but I am not certain.
```

Or upload [`witnesses/W003/transcription-audio.wav`](witnesses/W003/transcription-audio.wav).

After analysis, answer the third-person question:

```text
There was one person in the driver's seat, but I could not see them clearly.
```

Alternative unknown answer:

```text
I prefer not to answer.
```

Then build the scene specification.

## Step 6 — Generate the illustrative videos

For any witness with a scene specification:

1. On the testimony page choose **Open video**.
2. Choose **Generate video**.
3. Watch the labelled clip. It should be 6–10 seconds, 1280×720, and carry the burned-in
   caption “Illustrative visualisation — not actual footage”.
4. Confirm the page lists the transcript excerpt, clarification answers, reference images
   and scene specification that fed the clip.
5. If reference images were uploaded, confirm the clip uses up to the first three as
   environment/context references rather than as proof of the incident.

W001, W002 and W003 all have a scene specification after their clarification answer, so
each can produce its own clip. Building a new scene specification version (for example
after adding a reference image) allows another clip without removing the earlier one.

## Step 7 — Extract events and open the timeline

For each witness after analysis:

1. On the testimony page choose **Extract events**.
2. Wait for the event count to appear, then choose **Open timeline**.
3. Switch between **Combined** and **Individual witness**.
4. Select event cards to read each witness description, excerpt, certainty and source
   labels. Reference images, audio and generated video appear under Sources.
5. Proposed events carry a **Proposed** badge and a preview notice. They are operator-only
   until the approval phase is built.
6. The timeline uses the witness's described order. It does not invent clock times; relative
   labels such as “After the argument” or “Just after nine” are kept as written.

Expected event counts with the mock fixtures: W001 gallery ≥ 6, W002 gallery 6, W003
gallery 4, shop W001 5, shop W002 4.

## Step 8 — Role test

Sign out and sign in as `viewer@example.com` / `viewer123`. You should be able to read the
case, transcripts, audio, images, analysis, clarification answers, scene specifications and
generated clips. Processing and generation controls are hidden, backend writes return `403`,
and the timeline shows no proposed events.

## Things this case exercises

- Transcript-only and audio-only intake.
- Transcription, transcript correction and immutable originals.
- Reference images with all three usage roles.
- Testimony analysis with explicit, uncertain and unknown attributes.
- A clarification question per witness, with known and unknown answers.
- Versioned scene specifications with source and certainty per attribute.
- Cross-witness corroboration and conflict material for later phases:
  - two men and a vehicle are corroborated by all three;
  - clothing: dark jackets vs police-style uniforms;
  - vehicle: unknown vs light-coloured van vs dark car;
  - departure direction: river vs main road;
  - number of people: two vs a possible third;
  - observation gaps: W001 missed the departure, W003 did not see faces.

## Important limitation

The app currently runs deterministic mock providers. The mock transcript returned for an
audio upload is the matching scenario transcript, not a real transcription of the WAV. The
WAVs are synthesized readings of the transcripts, so they are useful for testing upload,
storage, playback, and the asynchronous job flow — not speech-recognition accuracy.
