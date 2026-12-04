# Video Generation Prompts

These prompts are for the application’s illustrative, witness-specific reconstruction stage.
Each one is based **only** on that witness’s testimony plus that witness’s clarification answer.
They are not a single shared reconstruction and must not be combined.

## Shared visual direction

- **Style:** realistic documentary reconstruction, observational, restrained, no cinematic
  hero shots, no dramatic music cues, no slow-motion.
- **Format:** 16:9, 24 fps, natural colour, slight film grain, no captions or titles burned in
  except the application’s own illustrative watermark.
- **Duration:** approximately **8 seconds** for the live provider. If the mock provider is
  used, the same beats may be extended to 16–20 seconds without adding new events.
- **Sound:** clips are silent. Dialogue and captions are added by the application’s subtitle
  layer; where a prompt includes spoken words, use them for subtitle timing only, not for
  generated audio.
- **Lighting:** early night, clear dark blue sky, dry and cold. Forecourt canopy and shop
  interior lights on. No rain, no snow, no bright daylight.
- **Continuity:** same shop layout, same counter, same fridges, same four pumps, same yellow
  tin. Character clothing must not change within a clip.
- **Faces:** the suspect’s face is covered by a hood and black mask. Do not invent facial
  features, tattoos, scars or jewellery. Where a witness did not see a detail, keep it neutral
  or out of frame.
- **No resolution of conflicts:** use each witness’s own description, even where it differs
  from another witness. Do not silently correct the jacket colour, the weapon, the time or the
  left/right wording.

## Shared negative prompt (base)

Use this as the starting point for every clip, then add the witness-specific negatives below.

```text
photorealistic face on the suspect, visible face, unmasked suspect, changing clothes,
different jacket, different build, extra suspects, extra customers, extra staff, police,
uniforms, blood, injury, fight, struggle, hostage, dramatic slow motion, cinematic lighting,
rain, snow, bright daylight, cartoon, anime, 3D render, video-game graphics, oversaturated
colours, fisheye distortion, warped shelves, changing room layout, moving counter, missing
fridges, extra doors, extra windows, changing pump layout, disappearing objects, floating
objects, objects changing colour, duplicated limbs, extra fingers, deformed hands, text
overlays, subtitles, captions, news graphics, timestamps, logos, watermarks other than the
application’s illustrative label, camera shake, rapid zooms, jump cuts, dream sequence,
flashback effects
```

---

## W001 — Nadia Rahman

### Specification

| Field | Detail |
|---|---|
| Witness | W001, Nadia Rahman, cashier |
| Location | Behind the checkout counter, east side of the shop |
| Camera | First-person from Nadia’s eye height, 1.55 m, just behind the counter, facing west towards the customer side; the glass entrance is in the left background |
| Lens / angle | 35 mm, eye level, locked-off with a very slight handheld breath; counter surface across the lower third |
| Distance to suspect | 1–2 m, front-on |
| Time / light | Early night, approximately 19:40 by the till clock (actual about 19:41–19:45); warm-white interior LEDs; dark blue night sky beyond the glass |
| Duration | About 8 seconds live; 16-second extended version optional |

**Characters visible**

- **Suspect:** male, about 5 ft 10–11 in, medium build, broadish shoulders. Dark navy blue
  hooded jacket, hood up. Black face mask. Black gloves. Grey joggers with elastic cuffs. White
  trainers. Black drawstring backpack with a round white logo on the back.
- **Nadia:** only her forearms and hands enter the lower frame. Dark green staff polo sleeve
  (her own uniform), no face, no full body. Her hands are visible when she opens the till and
  handles the notes.

**Objects and positions**

- Checkout counter across the lower frame, dark grey top.
- Till at frame right, with a grey screen and cash drawer.
- Card reader and black pen pot beside the till.
- Yellow rectangular “Harbour Lifeboat Fund” tin with a blue lifeboat graphic, on the counter
  beside the till.
- Black canvas tote bag placed on the counter by the suspect.
- Glass entrance in the left background, with dark forecourt and canopy lights visible.
- Central snack aisle and drinks fridges at the edges of the background.

### Generation prompt

```text
Realistic documentary-style reconstruction, 16:9, 24 fps, about 8 seconds. First-person point
of view from behind the checkout counter of a small British convenience shop in the early
night. The camera is at the cashier’s eye height, about 1.55 metres, looking west across the
dark grey counter towards the customer side. The glass entrance is in the left background. The
counter surface fills the lower third of the frame. On the counter are a grey till at frame
right, a card reader, a black pen pot, and a bright yellow rectangular charity collection tin
with a simple blue lifeboat graphic. Warm-white LED ceiling panels light the shop; beyond the
glass the sky is dark blue and the white canopy lights are on. No clock is legible.

A man enters from the glass door at frame left and walks to the counter. He is about 5 feet 10
to 11 inches, medium build, broadish shoulders, wearing a dark navy blue hooded jacket with the
hood up, a black face mask, black gloves, grey joggers with elastic cuffs, white trainers and a
black drawstring backpack with a round white logo. His face is covered and must not be visible.
He stops about one metre from the camera, facing the counter, and places a black canvas tote
bag on the counter. He speaks quietly: “Open the till. Put the notes in the bag. Don’t press
anything.” His voice is level; he does not shout. The clip remains silent; the line is for
subtitle timing only.

His right hand stays low against the counter edge. For a brief moment a small black folding
knife with a short open blade catches the light in that hand; the blade is low and pointed
towards the counter, never towards the camera. The cashier’s forearms and hands enter the lower
frame; she opens the till, takes out banknotes and puts them into the black canvas tote bag. The
man leans
forward slightly, takes the yellow collection tin with his left hand and puts it into the bag.
As he pulls back, the black pen pot is knocked off the counter and falls out of frame. He turns
and walks quickly towards the entrance. The glass door opens, the forecourt lights flare
briefly, and the doorway is empty. The camera stays behind the counter; it does not follow him
outside. End on the open till drawer, the empty space where the tin stood, and the fallen pen
pot on the floor.
```

### Negative prompt

```text
visible suspect face, unmasked face, facial features, tattoos, scars, earrings, second suspect,
accomplice, cashier face, cashier full body, customer in the shop, person at the fridges,
outside chase, street scene, car, vehicle, police, blood, injury, physical struggle, hostage,
gun, firearm, large knife, machete, sword, blade pointed at camera, dramatic stabbing motion,
slow motion, cinematic hero shot, changing jacket colour, jacket turning green, changing
clothing, changing backpack logo, extra bags, missing yellow tin, tin changing shape,
counter changing position, extra tills, cash counted on screen, legible clock, timestamp,
subtitles, captions, text, logo overlay, cartoon, 3D render, deformed hands, extra fingers
```

### Continuity notes

- The jacket is navy in this clip. Do not change it to green to match W002.
- The knife is visible only as a brief low glint in the right hand. It is not brandished.
- Nadia’s face is never shown; this is her point of view.
- The yellow tin is taken. The till remains open. The pen pot falls.
- Do not show the car, the forecourt chase or any other witness.

---

## W002 — Daniel Okafor

### Specification

| Field | Detail |
|---|---|
| Witness | W002, Daniel Okafor, customer |
| Location | Rear of the shop at the drinks fridges, north-west area |
| Camera | First-person from Daniel’s eye height, 1.70 m, looking south-east towards the entrance and the checkout counter |
| Lens / angle | 30 mm, eye level, static; the open fridge door edge and the low central shelving occupy the foreground, hiding lower bodies and hands |
| Distance to suspect | 7–9 m, side and rear view |
| Time / light | Early night, about 19:45; warm-white shop LEDs, dark forecourt through the glass |
| Duration | About 8 seconds live; 14–16-second extended version optional |

**Characters visible**

- **Suspect:** seen from his side and rear. About 5 ft 10 in–6 ft, medium build. **Dark olive
  green hooded jacket as this witness perceived it** (the ground truth is navy; this clip must
  preserve Daniel’s description, not correct it). Hood up. Black mask visible in profile.
  Black gloves. Grey joggers. White trainers. Black drawstring backpack with a round white logo.
- **Cashier:** a blurred figure behind the counter, only head and shoulders visible, no clear
  face or clothing detail. She is 7–9 m away.
- **Daniel:** not visible; camera is his point of view.

**Objects and positions**

- Foreground: edge of an open glass-door drinks fridge at frame left; central snack shelving
  across the lower half, about 1.8 m high, blocking the counter surface and the suspect’s hands.
- Checkout counter at frame left/centre, beyond the shelving.
- Glass entrance in the centre-right background, with the dark forecourt beyond.
- Black bag, seen only when it is lifted above the shelving.
- Yellow collection tin beside the till; it rises above the shelving and goes into the bag.
- No weapon and no hands are visible.

### Generation prompt

```text
Realistic documentary-style reconstruction, 16:9, 24 fps, about 8 seconds. First-person point
of view from a customer standing at the rear drinks fridges in a small British convenience
shop in the early night. The camera is at about 1.70 metres, looking south-east towards the
glass entrance and the checkout counter. In the foreground, the edge of an open glass-door
fridge is visible on the left, and tall central snack shelving about 1.8 metres high runs
across the lower half of the frame. The shelving blocks the counter surface and the lower half
of the people beyond it. Warm-white ceiling lights illuminate the shop. The entrance in the
centre-right background shows a dark blue night sky and forecourt lights.

A man enters through the glass door in the background and walks past the end of the central
aisle towards the counter. He is about 5 feet 10 inches to 6 feet, medium build, wearing a dark
olive-green hooded jacket with the hood up, a black face mask, black gloves, grey joggers,
white trainers and a black drawstring backpack with a round white logo. He is seen mostly from
his side and back, not his front. His face is covered.

As he reaches the counter at frame left, his lower body, hands and the counter surface are
hidden by the shelving. He speaks at the counter; the words are partly muffled by the shelving,
but the demand to open the till and put the notes in the bag is audible. The clip is silent. No
weapon and no hands are visible. A blurred cashier is visible from the head and shoulders up
behind the counter; do not show her clothing details or face clearly. A black bag is
lifted above the shelving, and the yellow collection tin rises and disappears into it. The man turns,
walks quickly towards the entrance, and exits. From this camera position he turns to frame-right
after leaving. The glass door closes. The camera stays at the fridge; it does not follow him
outside. End on the empty doorway and the blurred cashier looking after him.
```

### Negative prompt

```text
knife, blade, weapon, gun, visible knife in hand, clear weapon shape, suspect facing camera,
full face, unmasked face, facial features, navy jacket, blue jacket, black jacket, changing
jacket colour, second suspect, accomplice, extra customer, extra staff, cashier face in focus,
cash visible, banknotes counted, outside chase, forecourt run, car, vehicle, police, blood,
injury, struggle, hostage, dramatic lighting, slow motion, cinematic hero shot, camera moving
past shelving, clear view of counter surface, counter top visible, hands visible, weapon visible,
lower body visible through shelves, shelves disappearing, changing aisle height, changing room
layout, missing fridges, extra fridges, deformed hands, extra fingers, text, subtitles,
captions, timestamp, cartoon, 3D render
```

### Continuity notes

- The jacket is **olive green** in this clip because that is what Daniel reported. Do not
  colour-correct it to navy.
- The knife is **not visible**. His hands and the counter surface are hidden by the shelving;
  do not show a weapon, a blade or a clear dark object in his hand.
- The shelving must stay in the foreground and must continue to block the counter surface.
- The suspect exits and turns to frame-right from this viewpoint.
- Do not show the car, W003, W004 or the outside forecourt chase.

---

## W003 — Priya Shah

### Specification

| Field | Detail |
|---|---|
| Witness | W003, Priya Shah, forecourt attendant |
| Location | Forecourt, beside pump island A on the west side |
| Camera | First-person from Priya’s eye height, 1.60 m, facing north-east towards the shop entrance; then a slow pan left to follow the suspect west/north |
| Lens / angle | 28 mm, eye level, slight handheld; pump island edge and canopy pillar in the foreground |
| Distance to suspect | 6–10 m; side and three-quarter view |
| Time / light | About 19:46; early night, white canopy lights, warm shop interior, dark Harbour Lane to the left |
| Duration | About 8 seconds live; 18–20-second extended version optional |

**Characters visible**

- **Suspect:** male, about 6 ft, medium build, broadish shoulders. Dark navy blue hooded jacket,
  hood up, black mask, black gloves, grey joggers, white trainers, black drawstring backpack
  with a round white logo. Seen from the side/three-quarter as he crosses the forecourt and
  from behind as he runs away.
- **Cashier:** a distant blurred figure behind the shop glass, no clear face or clothing detail.
- **Priya:** not visible; camera is her point of view.

**Objects and positions**

- Foreground: edge of pump island A and a white canopy pillar at frame left/bottom; wet-look
  dry tarmac with white lines; pump two card reader nearby.
- Shop glass front across the middle distance, entrance centre-right, warm interior visible.
- Harbour Lane and low hedge at frame left, leading north.
- Yellow collection tin seen only as a brief yellow shape through the glass.
- No weapon, no cash, no car.

### Generation prompt

```text
Realistic documentary-style reconstruction, 16:9, 24 fps, about 8 seconds. First-person point
of view from a forecourt attendant standing beside pump island A at a small British petrol
station in the early night. The camera is at about 1.60 metres, facing north-east towards the shop
entrance, about 8 metres away. In the foreground at frame left are the edge of the pump island
and a white canopy pillar; the tarmac is dry with white parking lines. White canopy lights
illuminate the forecourt. The shop front is across the middle distance, with warm-white light
inside and dark blue night sky above. Harbour Lane and a low hedge are visible at frame left,
leading north.

A man walks in from the left side of the frame, coming from Harbour Lane across the forecourt
towards the shop. He is about 6 feet, medium build, broadish shoulders, wearing a dark navy
blue hooded jacket with the hood up, a black face mask, black gloves, grey joggers, white
trainers and a black drawstring backpack with a round white logo. His face is covered. He
passes about 7 metres from the camera, hands in his pockets, then stops at the glass door. He
pulls his gloves up and adjusts his hood, then enters.

Through the shop window, a blurred cashier stands behind the counter. The man is seen from
behind and side-on at the counter. He speaks, but the words are inaudible through the glass.
The clip is silent. A brief yellow shape — the charity tin — rises and disappears into the
black bag. No weapon and no cash are visible. The man turns and comes out fast, turns to
frame-left towards Harbour Lane, and runs past the camera. The camera pans left to follow him
as he runs around the west side of the shop and north up Harbour Lane, then holds on the empty
lane and hedge. No car is visible. End on the quiet forecourt.
```

### Negative prompt

```text
knife, blade, weapon, gun, visible weapon, cash, banknotes, clear view of till, suspect facing
camera, full face, unmasked face, facial features, green jacket, olive jacket, changing jacket
colour, second suspect, accomplice, extra customer, customer inside shop, cashier face in
focus, car, vehicle, headlights, police, blood, injury, struggle, hostage, dramatic lighting,
slow motion, cinematic hero shot, rain, snow, bright daylight, changing shop layout, missing
pumps, extra pumps, moving canopy, missing hedge, extra lane, deformed hands, extra fingers,
text, subtitles, captions, timestamp, cartoon, 3D render
```

### Continuity notes

- The jacket is navy in this clip.
- No weapon is seen. The yellow tin is only a brief shape through the glass.
- The suspect exits and turns to **frame-left** from this viewpoint, then runs north up Harbour
  Lane.
- No car appears. Priya did not see the car move.
- The pump island, canopy and hedge anchor the exterior layout.

---

## W004 — Tom Whitaker

### Specification

| Field | Detail |
|---|---|
| Witness | W004, Tom Whitaker, resident across the road |
| Location | First-floor flat window at 14 Quay Street, south side of the road |
| Camera | Fixed viewpoint from the window, about 5 m above street level, facing north; 50 mm lens with slight handheld drift; window frame or sill may edge the frame |
| Distance / angle | About 40 m from the shop entrance; elevated, oblique view of the forecourt and shop front |
| Time / light | About 19:50 by Tom’s mantel clock (actual about 19:39); early night, street lamps and canopy lights on, shop interior warm |
| Duration | About 8 seconds live; 20–24-second extended version optional |

**Characters visible**

- **Suspect:** a distant figure in a dark hooded jacket. Navy or green is not distinguishable
  from this distance; keep the jacket dark and neutral. Hood up. Average height and build.
  Light-coloured shoes may be visible. No face. No weapon. No tin. No cash.
- **Cashier:** a distant shape behind the shop glass, no clear face.
- **Driver:** not visible. The car is seen but the driver is not.

**Objects and positions**

- Window viewpoint: the flat’s dark room edge or sill at the bottom of frame; Quay Street
  below; forecourt in the middle; shop front across the frame; Harbour Lane mouth at frame
  left; the road continues east out of frame.
- Shop entrance centre-right of the shop front.
- Dark blue hatchback in Harbour Lane, mostly hidden until it pulls out.
- The car’s headlights come on at the lane mouth; it turns east (frame-right) and drives away.
- No registration is legible.

### Generation prompt

```text
Realistic documentary-style reconstruction, 16:9, 24 fps, about 8 seconds. Fixed viewpoint
from a first-floor flat window across a two-lane road in the early night, about 5 metres above
street level, looking north towards a small British petrol station and convenience shop about
40 metres away. A dark window sill or frame edges the bottom of the shot. The forecourt is in
the middle distance, the shop front across the frame, Harbour Lane and a low hedge at frame
left, and the road continues east out of frame. Street lamps and the white canopy lights are
on; the shop interior is warm-white. The sky is deep blue night. The view is from the flat
window.

A figure in a dark hooded jacket with the hood up walks from the mouth of Harbour Lane at frame
left, crosses the forecourt, and stops at the shop entrance at centre-right. He is average
height and build; the jacket is simply dark, with no clear navy or green cast. He pauses, then
enters. Through the shop window, a distant blurred shape stands at the counter with a cashier
behind it. No hands, weapon, cash or tin are visible from this distance.

A few minutes later, compressed for the clip, the figure comes out and runs to frame-left along
the front of the shop, disappearing around the corner into Harbour Lane. No sound is audible
from this distance; the clip is silent. About a minute after that, a dark blue older-style
hatchback pulls out of Harbour Lane, its headlights coming on as it reaches the road. It turns
to frame-right/east and drives out of view. The driver is never visible, and the suspect is
never shown getting into the car. End on the empty forecourt and the shop front.
```

### Negative prompt

```text
close-up, interior close-up, clear view through shop window, suspect face, unmasked face,
facial features, weapon, knife, gun, cash, banknotes, yellow tin, clear clothing colour, navy
jacket, green jacket, second suspect, accomplice, driver visible, person entering car, car
registration, legible number plate, police, blood, injury, struggle, hostage, dramatic
lighting, slow motion, cinematic hero shot, rain, snow, bright daylight, changing shop layout,
missing canopy, extra pumps, moving buildings, changing lane position, deformed hands, extra
fingers, text, subtitles, captions, timestamp, cartoon, 3D render
```

### Continuity notes

- The jacket is deliberately **dark and colour-neutral** from this distance. Do not resolve the
  navy/green conflict.
- The suspect is **not** shown getting into the car. The car leaves; the link is unconfirmed.
- No weapon, tin, cash or clear face is visible.
- The car turns east (frame-right from Tom’s viewpoint).
- The car’s registration is muddy and illegible. Do not invent one.

---

## Cross-video continuity matrix

| Detail | W001 | W002 | W003 | W004 |
|---|---|---|---|---|
| Suspect jacket | Navy | Olive green (his perception) | Navy | Dark, colour-neutral |
| Hood | Up | Up | Up | Up |
| Mask | Black | Black | Black | Not distinguishable |
| Gloves | Black | Black | Black | Not distinguishable |
| Joggers | Grey | Grey | Grey | Dark/neutral |
| Trainers | White, scuffed | White | White | Light-coloured |
| Backpack | Black, round white logo | Black, round white logo | Black, round white logo | Not distinguishable |
| Knife | Briefly visible, low | Not visible | Not visible | Not visible |
| Cash | Notes into bag | Not visible | Not visible | Not visible |
| Yellow tin | Taken | Taken over shelving | Brief yellow shape | Not visible |
| Exit wording | Does not state | Turns frame-right | Turns frame-left | Runs frame-left |
| Car | Not seen | Not seen | Not seen moving | Seen leaving; driver unseen |

## How to map this to the application

- Use the **Witness POV Studio** for each witness after their scene specification is built.
- Keep each clip attached to its own testimony and scene version.
- Do not reuse W001’s clip for W002, W003 or W004.
- The application’s live provider may only produce 8 seconds. The prompts above give the
  essential beats; if a longer mock clip is generated, expand the timing without adding new
  events or characters.
- If the application exposes a negative prompt field, paste the relevant negative prompt. If
  it does not, keep the “must not appear” notes with the scene specification so the operator
  can check the output.
