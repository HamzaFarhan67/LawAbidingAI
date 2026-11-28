# PROJECT MASTER SPECIFICATION
## Multi-Witness Case Visualization and Chronological Timeline Platform

**Hackathon:** Kiroween 2026  
**Category:** Frankenstein  
**Development platform:** Kiro IDE / CLI / Web / Crew  
**Project status:** Hackathon prototype  
**Primary objective:** Build a working, AI-powered platform that converts multiple witness testimonies and supporting crime-scene materials into a continuously updated, chronological and source-linked visual representation of a case.

---

# 1. PROJECT OVERVIEW

## 1.1 The Concept

The project is an AI-powered case visualization platform designed to help courtroom participants understand complex incidents through multiple witness accounts.

In a conventional courtroom, witnesses provide their testimonies independently. Each testimony describes the incident from a particular perspective, and different witnesses may provide overlapping, incomplete or conflicting descriptions.

Understanding how these accounts relate to one another can be difficult, particularly when an incident involves several people, locations, movements and events occurring over time.

This platform addresses that problem by converting individual witness testimonies into structured, illustrative scene representations and organizing them within a shared chronological case timeline.

The system processes each witness independently:

1. The witness submits their testimony through an audio recording or uploaded recording.
2. The system transcribes and analyses the testimony.
3. The witness provides available crime-scene photographs or other relevant reference images.
4. An AI agent identifies the visual information needed to represent the described events.
5. If essential scene details are missing or ambiguous, the agent asks the witness a small number of neutral, scene-focused clarification questions.
6. The system generates an illustrative video representing that individual witness's account.
7. The testimony, extracted events, generated video and supporting material references are submitted to the central case timeline.
8. An AI-assisted timeline update identifies new events, related existing events, overlapping accounts and potential conflicts.
9. A case operator reviews the proposed timeline changes and approves them before they become part of the approved timeline.

The process repeats as additional witnesses provide testimonies.

The result is a continuously evolving chronological visualization of the case, where multiple witness accounts can be examined together without automatically merging conflicting descriptions into one supposedly correct narrative.

## 1.2 Core Product Philosophy

The platform is not intended to determine what objectively happened.

Its purpose is to organize, visualize and present the information supplied by witnesses and supporting materials in a structured and understandable way.

The system must preserve the distinction between:

- What an individual witness explicitly described.
- What multiple witnesses independently described.
- What supporting material depicts or contains.
- What the AI inferred from the available information.
- What different witnesses describe differently.
- What remains unknown or uncertain.

The AI must never determine witness credibility, declare a disputed event to be true, or silently select one account over another.

The generated videos are illustrative representations of individual witness accounts, not recordings or verified reconstructions of the actual incident.

## 1.3 Target Users

The platform has four principal user groups.

**1. Judge**
- Access the overall case timeline.
- Review witness accounts and associated visualizations.
- Inspect conflicting descriptions and supporting materials.
- Review historical timeline versions.
- Control which visualizations are approved for courtroom presentation.

**2. Lawyers**
- Explore the chronological sequence of events.
- Compare different witness accounts.
- Identify overlapping and conflicting descriptions.
- Open original testimony transcripts and relevant recordings.
- Inspect references to supporting evidence.
- Use the timeline to organize and understand the case.

**3. Jury**
- Access the presentation-approved visual timeline.
- Explore events and their associated descriptions.
- View approved illustrative videos.
- Understand which witnesses described particular events.
- See clearly identified disagreements and uncertainties.

**4. Case Operator**
- Manage testimony processing.
- Review AI-generated timeline updates.
- Approve or reject proposed changes.
- Monitor processing errors.
- Ensure that source material and generated visualizations remain correctly associated.

The operator is the primary user responsible for maintaining the approved timeline.

---

# 2. HACKATHON CONTEXT AND REQUIREMENTS

## 2.1 Kiroween 2026 — Frankenstein Track

The project is being developed for the Frankenstein category.

The category focuses on combining seemingly incompatible technologies into one unexpectedly powerful application.

This project combines:

- Generative AI and large language models.
- Speech recognition and transcription.
- Adaptive AI agents.
- Computer vision and image analysis.
- Event extraction and information retrieval.
- Chronological graph-based data organization.
- AI-generated illustrative video.
- Interactive data visualization.
- Evidence and source provenance.

The combination is intended to demonstrate how technologies that usually operate independently can work together to improve the understanding of complex, multi-perspective events.

The project should clearly demonstrate this combination rather than appearing to be a simple transcription application or a generic AI video generator.

## 2.2 Official Hackathon Requirements

The development team must ensure that the final project satisfies the official Kiroween 2026 requirements.

The following are mandatory submission considerations:

1. A working software application built using Kiro.
2. A functional application URL or accessible testing build.
3. A public GitHub repository.
4. An open-source licence file in the repository.
5. The `.kiro` directory at the repository root, committed and not ignored.
6. A project description explaining the application's features and functionality.
7. A public YouTube demonstration video under three minutes.
8. A description of how Kiro was used during development.
9. The selected category must be Frankenstein.

The application must function consistently and as represented in the demonstration video.

The project must be newly created during the hackathon submission period. Any pre-existing components incorporated into it must be disclosed in accordance with the official rules.

The development team should verify the latest official rules before submission.

## 2.3 Judging Criteria

The project must be developed with all five judging criteria in mind.

### A. Potential Impact — 20%

The application should demonstrate a credible solution to a real problem.

Demonstrate:
- How multiple testimonies become easier to understand.
- How the platform organizes information chronologically.
- How it identifies differences between witness accounts.
- How source-linked videos improve visual understanding.
- How judges, lawyers and juries can navigate complex cases more efficiently.

The demonstration should focus on a realistic courtroom use case rather than presenting the application as an experimental AI tool.

### B. Technological Implementation — 20%

Demonstrate meaningful technical implementation and effective use of Kiro.

Important components include:
- Speech-to-text processing.
- Structured LLM extraction.
- Multimodal testimony and image analysis.
- Adaptive clarification questioning.
- Event correlation across multiple testimonies.
- Chronological timeline generation.
- Conflict and uncertainty detection.
- Video generation integration.
- Database-backed versioning and approval workflows.

Kiro must be used meaningfully throughout development.

Use spec-driven development, steering documents, agent hooks, custom agents and MCP integrations where they genuinely improve the implementation process.

Document actual usage rather than claiming features that were not used.

### C. Design — 20%

The application must feel like a coherent, usable product.

Priorities:
- Clear information hierarchy.
- Minimal visual clutter.
- Consistent interaction patterns.
- Simple navigation.
- Readable timelines.
- Clearly distinguishable witness accounts.
- Straightforward video viewing.
- Accessible source references.
- Appropriate role-based interfaces.

Avoid designing an excessively complicated legal dashboard.

### D. Innovation / Idea — 20%

The central innovation is the integration of independent witness accounts into a continuously evolving, source-linked chronological visualization.

The application should demonstrate:
- Multiple perspectives of the same incident.
- Overlapping witness timelines.
- Automated event correlation.
- Identification of conflicting descriptions.
- Independent witness-specific videos.
- A shared, versioned case timeline.
- Human approval of AI-generated changes.

### E. Presentation — 20%

The final demonstration must clearly show the entire workflow.

The recommended demonstration sequence is:

1. Introduce the problem.
2. Submit Witness 1's testimony.
3. Show transcription and clarification.
4. Upload crime-scene reference images.
5. Generate Witness 1's illustrative video.
6. Show the video and events appearing in the timeline.
7. Submit Witness 2's testimony.
8. Show how the AI correlates events and identifies conflicting descriptions.
9. Show the proposed timeline update.
10. Approve the update as the case operator.
11. Explore the combined timeline and compare the two witness accounts.

The final video must remain under three minutes.

---

# 3. PRODUCT WORKFLOW

The application must follow an incremental, witness-by-witness processing workflow.

It must not wait until every witness has testified before beginning to construct the timeline.

## 3.1 Overall Workflow

**Stage 1 — Witness Testimony Intake**

A witness provides their testimony.

Supported input methods:
- Live audio recording through the browser.
- Uploaded audio recording.
- Optional transcript input for testing and fallback purposes.

Each testimony must be associated with a unique witness record and case session.

The original audio must be preserved.

**Stage 2 — Transcription**

The audio is converted into text using a speech-to-text service.

The system should:
- Preserve the original recording.
- Store the generated transcript.
- Preserve timestamps where supported.
- Identify transcription errors where possible.
- Allow the operator to inspect the transcript.
- Keep corrections separately recorded rather than silently replacing the original transcript.

**Stage 3 — Reference Material Collection**

The witness or authorized operator can supply crime-scene photographs and other relevant reference materials.

Examples:
- Crime-scene photographs.
- Building or room photographs.
- Road and street photographs.
- Floor plans.
- Location reference images.
- Photographs of relevant objects.
- Other approved supporting documents.

Reference material is optional.

The system must continue functioning if no images are supplied.

The application should distinguish between:
- Images supplied to help construct the visual environment.
- Evidence that supports a particular factual description.
- Images that are merely contextual references.

An image must not automatically be treated as proof of every detail depicted within it.

**Stage 4 — AI Testimony and Reference Analysis**

The AI analyses the transcript and available reference images.

It extracts:
- People.
- Objects.
- Vehicles.
- Locations.
- Actions.
- Movements.
- Temporal references.
- Spatial relationships.
- Environmental details.
- Relevant visual characteristics.
- Uncertainties and missing information.

The analysis must distinguish information explicitly stated by the witness from information visible in reference material and information inferred by the AI.

**Stage 5 — Scene-Focused Clarification**

The AI determines whether additional information is required to construct the illustrative video.

If essential information is missing or ambiguous, it asks neutral follow-up questions.

Questions must be directly related to scene and video generation.

The system must not conduct legal cross-examination or investigate the witness's credibility.

The clarification process is described in detail in Section 5.

**Stage 6 — Individual Scene Generation**

The system constructs a structured scene specification using:
- The original testimony.
- Clarification responses.
- Available reference images.
- Explicitly identified visual attributes.
- Unknown and uncertain attributes.

The structured specification is sent to the video-generation provider.

The generated video represents that individual witness's account.

Each video must remain independently associated with its originating testimony.

**Stage 7 — Event Extraction and Correlation**

The system extracts the events described by the witness and determines whether they relate to existing timeline events.

It identifies:
- New events.
- Existing events receiving additional observations.
- Potentially overlapping events.
- Conflicting descriptions.
- Uncertain chronological relationships.

The system must not automatically merge incompatible accounts into a single narrative.

**Stage 8 — Proposed Timeline Update**

The AI prepares a structured update containing:
- New event nodes.
- Additional witness observations.
- New video references.
- Supporting material references.
- Potential conflicts.
- Inferences and uncertainties.
- Changes to existing event relationships.

The operator receives a concise summary of the proposed changes.

**Stage 9 — Operator Approval**

The operator reviews the proposed changes.

The interface should clearly explain what will change.

The operator can:
- Approve the update.
- Reject the update.
- Inspect details before approving.
- Retry failed processing where appropriate.

Only approved changes are incorporated into the approved timeline.

**Stage 10 — Continuous Case Development**

The process repeats for each additional witness.

The timeline evolves as more testimonies are processed.

Previously approved versions remain accessible.

---

# 4. CENTRAL CASE TIMELINE

The chronological timeline is the primary feature of the platform.

The testimony-to-video module is an important component, but the central product is the shared case timeline.

## 4.1 Purpose

The timeline organizes the incident into chronological events and connects each event to the witness observations, videos and supporting materials associated with it.

It should make it possible to understand:
- What events have been described.
- Which witnesses described each event.
- How different accounts overlap.
- Where accounts disagree.
- What supporting materials are available.
- Which details are uncertain.
- How the timeline has evolved throughout the case.

The timeline must not be treated as a verified reconstruction of the incident.

It is a structured representation of the available accounts and supporting information.

## 4.2 Timeline Structure

Use a shared chronological axis with separate witness lanes.

For example:

**Case: Incident A**

| Timeline period | Witness 1 | Witness 2 | Witness 3 |
|---|---|---|---|
| Initial event | Car approaches | Car approaches | Not observed |
| Next event | Person exits | Different person exits | Not observed |
| Confrontation | Describes an argument | Describes shouting | Hears shouting |
| Physical contact | Describes a punch | Describes a push | Sees someone fall |
| Departure | Person runs north | Person runs east | Not observed |

The example is illustrative.

The actual timeline must display source-linked event nodes rather than hardcoded examples.

## 4.3 Required Timeline Views

The interface should provide three primary views.

### A. Combined Timeline

Displays events from all witnesses on a shared chronological axis.

Features:
- Separate witness lanes.
- Related event connections.
- Overlapping observations.
- Conflict indicators.
- Supporting material indicators.
- Expandable event cards.

### B. Individual Witness Timeline

Displays only the observations belonging to a selected witness.

Features:
- Their original testimony.
- Extracted events.
- Their generated video.
- Their clarification responses.
- Their associated reference materials.
- Their event sequence.

### C. Witness Comparison View

Allows the operator, judge or lawyer to compare selected witnesses.

Features:
- Shared event alignment.
- Side-by-side descriptions.
- Differences between observations.
- Supporting material references.
- Uncertainty indicators.

The interface should not display all three views simultaneously by default.

Use a simple tab or view selector.

## 4.4 Timeline Event Cards

Each event should be represented through a concise, expandable card.

A timeline event should contain:

- Event title.
- Brief event description.
- Approximate or established time information.
- Linked witnesses.
- Witness-specific descriptions.
- Associated generated videos.
- Supporting material references.
- Conflict or uncertainty indicators.
- Related event connections.

The default card should remain compact.

Detailed information should appear when the user selects or expands it.

Do not overload every event card with all available information.

## 4.5 Chronological Ordering

Events must be ordered according to their described occurrence in the incident, not according to the order in which witnesses submitted their testimonies.

The system must preserve testimony submission timestamps separately.

Supported temporal representations:

- Exact timestamp, if explicitly established.
- Approximate time.
- Time range.
- Relative ordering.
- Uncertain ordering.
- Conflicting temporal descriptions.

Do not invent exact timestamps when witnesses only provide approximate timing.

If the ordering of two events cannot be established, preserve the uncertainty instead of forcing an arbitrary sequence.

## 4.6 Supporting Material and Evidence References

The timeline must include supporting material references.

Examples:
- Original witness audio.
- Transcript excerpts.
- Crime-scene photographs.
- Location photographs.
- Floor plans.
- Documents.
- Generated illustrative videos.
- Other authorized attachments.

Each reference must have a clear source record.

The system should allow users to open or inspect the relevant material from the event card.

The initial prototype does not need a complete digital evidence-management system.

It only needs reliable attachment storage, metadata and source linking.

---

# 5. TESTIMONY ANALYSIS AND CLARIFICATION AGENT

This module is responsible for analysing an individual testimony and collecting the information needed for its illustrative video.

It must not act as a lawyer, investigator or cross-examiner.

## 5.1 Primary Responsibility

The agent must understand the witness's described events sufficiently to construct a visual scene.

It should identify missing or ambiguous visual information and ask only the questions that are genuinely necessary for scene generation.

It must not ask questions simply to make the testimony longer or more detailed.

## 5.2 Information Categories

The agent should analyse the following categories.

**People**
- Number of people.
- Relevant appearance descriptions.
- Clothing, if described.
- Approximate positions.
- Actions and movements.

**Objects and Vehicles**
- Relevant objects.
- Vehicle descriptions.
- Approximate positions.
- Interactions with people or other objects.

**Environment**
- Indoor or outdoor setting.
- Buildings.
- Roads.
- Rooms.
- Entrances and exits.
- Relevant environmental characteristics.
- Lighting, when visually important.

**Spatial Relationships**
- Relative positions.
- Distances, when provided.
- Directions.
- Movement paths.
- Relationships between people and objects.

**Actions**
- What happened.
- Who performed each action.
- The order of actions.
- Relevant transitions.

**Timeline**
- Approximate timing.
- Event sequence.
- Duration, if described.
- Uncertain ordering.

**Witness Perspective**
- Where the witness was located.
- What they could observe.
- Whether they had a restricted view.
- Whether they directly observed the event or describe it indirectly.

**Uncertainty**
- Details the witness cannot remember.
- Details the witness did not observe.
- Ambiguous descriptions.
- Uncertain visual attributes.

## 5.3 Clarification Behaviour

The agent must:

1. Analyse the entire testimony before asking questions.
2. Identify details that are necessary for video generation.
3. Consider available reference images before deciding what remains unclear.
4. Ask one question at a time.
5. Use each answer to update its structured scene representation.
6. Avoid repeating questions already answered.
7. Stop when sufficient information is available.

Example:

Witness testimony:

"I was standing outside a shop when a man got out of a car and started arguing with another man. After a while, he hit him and ran away."

Potential clarification questions:

- Where were you standing relative to the shop and the car?
- Where was the second man when the argument started?
- Which person hit the other?
- In which direction did the person run?
- Did you see the person get out of the vehicle, or did you first notice him outside?

Only ask the questions that are necessary for the intended visualization.

Do not automatically ask every question in this example.

## 5.4 Questions the Agent Must Avoid

Do not ask questions about:

- The witness's motive.
- Whether the witness is telling the truth.
- Whether the witness can prove the incident.
- Whether the witness believes a person is guilty.
- The legal significance of an action.
- Speculative explanations of why an individual behaved in a particular way.

Do not pressure witnesses to resolve conflicting statements.

Do not ask witnesses to agree with another witness's description.

## 5.5 Handling Unknown Information

The witness must be able to respond:

- I do not remember.
- I am not sure.
- I did not see that.
- I do not know.
- I prefer not to answer.

The system must preserve these responses.

Unknown information must remain unknown.

The video generator should use neutral visual representations for unspecified attributes rather than inventing details.

## 5.6 Structured Agent Output

The agent should return validated structured JSON.

Suggested schema:

{
  "witness_id": "W001",
  "scene_ready": true,
  "missing_information": [],
  "questions": [],
  "entities": [],
  "events": [],
  "spatial_relationships": [],
  "temporal_relationships": [],
  "uncertainties": [],
  "reference_materials": [],
  "scene_specification": {}
}

This is a conceptual schema. Implement the final version using Pydantic models.

The backend must validate all model outputs before storing or forwarding them.

---

# 6. MULTIMODAL TESTIMONY AND IMAGE ANALYSIS

The system must consider both the witness testimony and available crime-scene reference images when constructing the individual video.

## 6.1 Image Input

Allow the witness or authorized operator to upload relevant images.

For the prototype, support common image formats such as JPEG, PNG and WebP.

Set reasonable file-size and file-count limits.

## 6.2 Image Analysis

A vision-capable model should analyse the supplied images.

It may identify:
- Visible objects.
- Environmental characteristics.
- Buildings and room layouts.
- Roads and entrances.
- Approximate spatial relationships.
- Relevant visual features.

The image analysis should not infer hidden details or claim that a photograph establishes something that is not visible.

## 6.3 Relationship Between Testimony and Images

The system must distinguish three sources:

1. Information explicitly provided in testimony.
2. Information visible in reference images.
3. AI interpretations or assumptions.

If the testimony describes a building entrance and an uploaded image visibly shows that entrance, the image may help construct the environment.

However, the system must not assume that the photograph depicts the exact moment of the incident unless that is established by its source information.

## 6.4 Reference Image Usage in Video Generation

The generated video should use reference images where supported by the selected provider.

The provider integration should support:
- Text-to-video.
- Image-conditioned video generation, where available.
- Multiple reference images, where supported.
- Asynchronous generation and status polling.

Do not assume every video-generation provider supports all these features.

Implement a provider abstraction so the provider can be changed without rewriting the application.

## 6.5 Source Attribution

Every relevant scene attribute should record its source.

Suggested source types:

- `original_testimony`
- `clarification_response`
- `reference_image`
- `reference_document`
- `user_correction`
- `ai_interpretation`

Suggested certainty levels:

- `explicit`
- `corroborated`
- `inferred`
- `uncertain`
- `unknown`

These labels must remain separate. For example, `corroborated` does not mean legally verified.

---

# 7. INDIVIDUAL VIDEO GENERATION MODULE

## 7.1 Purpose

This module generates an illustrative video for each individual witness account.

It is not responsible for generating one definitive video of the entire incident.

Every video must remain linked to the testimony and scene specification from which it was generated.

## 7.2 Generation Workflow

1. Receive the validated scene specification.
2. Receive available reference images.
3. Prepare the provider-specific generation request.
4. Submit the request to the video-generation service.
5. Store the generation job ID.
6. Track asynchronous processing.
7. Retrieve the completed video.
8. Store the video securely.
9. Associate the video with the correct witness, testimony and scene specification.
10. Make the video available from the witness's timeline entries.

## 7.3 Video Generation Requirements

- Use a provider abstraction.
- Store provider and model identifiers.
- Store generation parameters.
- Store the source scene specification version.
- Track processing status.
- Handle failed and timed-out requests.
- Avoid duplicate generation requests.
- Provide a retry mechanism.
- Keep the original generated output.
- Do not regenerate the video every time a timeline event changes.

The system should generate videos only after the individual witness's scene specification is sufficiently complete.

## 7.4 Cost Management

Video generation may be the most expensive external AI operation.

The prototype should:

- Generate short clips.
- Use a low-cost model suitable for the required quality.
- Limit the number of generation attempts.
- Avoid automatic regeneration after minor edits.
- Cache completed results.
- Use a mock provider during development.
- Allow the operator to trigger a retry when necessary.

Do not build the application around a single expensive provider.

## 7.5 Video Presentation

Every video should have a clear label:

"Illustrative visualization generated from Witness W001's account."

The interface should provide access to:

- The generated video.
- The originating testimony.
- The relevant transcript.
- The clarification responses.
- The reference images used.
- The scene specification version.

Do not present the generated video as actual crime-scene footage.

---

# 8. EVENT EXTRACTION AND CORRELATION ENGINE

This is one of the most important AI components of the platform.

Its responsibility is to convert individual witness accounts into event records and relate those records to the existing case timeline.

## 8.1 Event Extraction

For each testimony, extract individual events.

An event may include:

- Event description.
- Actors.
- Objects.
- Actions.
- Location.
- Approximate time.
- Duration.
- Temporal relationships.
- Spatial relationships.
- Witness source.
- Supporting references.
- Uncertainty.

Every extracted event must retain its source testimony.

## 8.2 Event Correlation

When a new witness submits a testimony, the system must determine whether each extracted event:

1. Appears to describe an existing event.
2. Introduces a new event.
3. May overlap with an existing event.
4. Cannot confidently be matched to an existing event.

The system should use:
- Semantic similarity.
- Entity matching.
- Temporal overlap.
- Location similarity.
- Action descriptions.
- Context from surrounding events.

Do not rely on text similarity alone.

For example, two witnesses may describe the same event using completely different language.

## 8.3 Event Matching Confidence

The system should produce an internal match confidence or classification.

Suggested categories:

- `strong_match`
- `possible_match`
- `no_match`
- `ambiguous_match`

A strong match can be proposed for linking, but the relationship must remain reversible.

A possible or ambiguous match should not be automatically merged.

The operator must be able to inspect uncertain event relationships.

## 8.4 Avoiding Incorrect Merges

This is a critical requirement.

Suppose Witness 1 describes a person entering a car, while Witness 2 describes a person exiting a car.

The system must not automatically merge these descriptions into one event.

It should determine whether they might refer to:
- Different people.
- Different moments.
- Different vehicles.
- The same event described differently.

If the relationship is uncertain, preserve separate observations and flag the possible relationship.

## 8.5 Event Relationships

The event graph should support relationships such as:

- `before`
- `after`
- `during`
- `overlaps`
- `possibly_same_event`
- `related_to`
- `conflicts_with`

Only create relationships that are supported by the available information.

Do not force a complete chronological sequence if the testimonies do not establish one.

---

# 9. CONFLICT, CORROBORATION AND UNCERTAINTY MANAGEMENT

## 9.1 Purpose

The platform should identify differences between witness accounts and make them visible in the timeline.

It must not attempt to resolve the differences by deciding which witness is correct.

## 9.2 Potential Conflict Categories

Support the following categories:

- `action_conflict`
- `identity_conflict`
- `appearance_conflict`
- `object_conflict`
- `location_conflict`
- `direction_conflict`
- `timeline_conflict`
- `spatial_conflict`
- `sequence_conflict`
- `description_conflict`
- `observation_gap`

## 9.3 Conflict Record

Each conflict should contain:

- Conflict ID.
- Related event IDs.
- Involved witness IDs.
- Description of the difference.
- Supporting testimony excerpts.
- Relevant timestamps.
- Associated evidence references.
- Classification.
- Review status.
- Creation timestamp.

Suggested review statuses:

- `detected`
- `operator_reviewed`
- `linked_to_event`
- `dismissed`
- `unresolved`

A conflict must not be treated as a confirmed contradiction merely because two descriptions differ.

The system should distinguish:
- Directly incompatible descriptions.
- Potentially different observations.
- Missing information.
- Different levels of observational detail.

## 9.4 Corroboration

When multiple witnesses independently describe a similar event, the system may classify it as a corroborated observation.

However, corroboration must not be presented as proof that the event occurred.

Each supporting witness account must remain accessible.

The platform must never convert corroboration into a verified fact.

## 9.5 AI Inferences

The system may generate useful inferences for organizing events.

For example:

- A witness describes someone entering a building.
- Another witness describes seeing that person inside the building later.

The system may suggest a possible transition between the observations.

However, it must label this as an inference.

Every inference must:
- Have an explanation.
- Reference its supporting source material.
- Identify the underlying assumptions.
- Remain distinguishable from directly stated information.
- Be removable or revisable by an authorized operator.

Do not create a section labelled "Verified Facts" or "Definitely True."

Use "Case Notes and Observations" instead.

---

# 10. CENTRAL TIMELINE UPDATE AND OPERATOR APPROVAL

## 10.1 Automatic Analysis, Human Approval

The timeline should be continuously updated internally as testimonies are processed.

However, new changes must be presented to an operator for approval before becoming part of the approved case timeline.

The AI should not silently modify the approved timeline.

## 10.2 Proposed Update Structure

After processing a new testimony, the system generates a proposed update.

It may include:

- New events.
- Additional observations attached to existing events.
- New witness lanes.
- New video references.
- New supporting material references.
- Potential conflicts.
- Corroborating descriptions.
- New inferences.
- Updated event relationships.

## 10.3 Operator Approval Interface

The interface should present a concise change summary.

Example:

**Proposed update — Witness 2**

Changes:
- 2 new events identified.
- 3 observations added to existing events.
- 1 potential conflict identified.
- 1 generated video attached.
- 2 supporting photographs linked.

Actions:

- Approve update.
- Review details.
- Reject update.

The primary action should be clearly visible.

The operator should not have to inspect every individual database record to approve a normal update.

Detailed inspection should remain available when needed.

## 10.4 Approval Rules

- Only approved changes enter the approved timeline.
- Rejected updates remain recorded in the audit history.
- The system must not delete original testimony.
- Previously approved versions must remain accessible.
- Changes to existing events must be recorded.
- The operator's identity and approval timestamp must be stored.
- The system must prevent duplicate approvals.
- Failed updates must be recoverable.

## 10.5 Versioning

Each approved timeline update should create a new version.

Example:

| Version | Change |
|---|---|
| V1 | Witness 1 processed |
| V2 | Witness 2 added |
| V3 | Witness 3 added |
| V4 | New event added after another testimony |
| V5 | Event relationship updated after operator review |

Users with permission should be able to inspect historical versions.

The system should be able to identify exactly what changed between versions.

---

# 11. USER INTERFACE AND HUMAN-COMPUTER INTERACTION

The UI must be interactive but not cluttered.

The platform is intended for courtroom participants and case operators, not primarily for software engineers.

The interface should prioritize clarity, predictability and ease of use over the number of available controls.

## 11.1 Core HCI Principles

**1. Simplicity**

Show only the controls needed for the current task.

Avoid exposing every advanced feature on the main screen.

**2. Progressive Disclosure**

Show basic information first.

Allow users to expand event details, supporting materials, witness comparisons and technical information when needed.

**3. Recognition Over Recall**

Use visible labels, familiar icons, consistent navigation and clear status indicators.

Users should not need to remember hidden commands or complicated workflows.

**4. Consistency**

Use consistent event cards, witness labels, status colours, buttons and navigation patterns.

**5. Feedback**

Every important action should produce clear feedback.

Examples:
- Testimony uploaded.
- Transcription processing.
- Video generation in progress.
- Timeline update awaiting approval.
- Update approved.
- Video generation failed.

**6. Error Prevention**

Prevent accidental deletion, incorrect approvals and changes to original testimony.

Use confirmation for destructive or irreversible actions.

**7. Minimal Cognitive Load**

Do not show too many timelines, filters, charts and action panels simultaneously.

Use a sensible default view.

**8. Accessibility**

Use readable typography, sufficient contrast, clear focus states and understandable labels.

Do not rely on colour alone to communicate conflicts or statuses.

## 11.2 Interface Layout

Recommended main layout:

**Left Sidebar**
- Case name.
- Timeline.
- Witnesses.
- Supporting materials.
- Review queue.
- Settings, where appropriate.

**Main Workspace**
- Combined chronological timeline.
- Witness lanes.
- Event cards.
- Conflict indicators.
- Timeline view selector.

**Context Panel**
- Appears when an event or witness is selected.
- Displays relevant details.
- Provides video and evidence references.
- Shows witness descriptions.

The context panel should be collapsible.

Do not permanently display all details.

## 11.3 Primary Screens

### Screen 1 — Case Dashboard

Show:
- Case title.
- Number of witnesses.
- Number of processed testimonies.
- Timeline status.
- Pending approvals.
- Recent updates.

Keep the dashboard concise.

### Screen 2 — Witness Intake

Provide:
- Record testimony.
- Upload audio.
- Add reference images.
- Submit testimony.

Use a guided workflow.

Do not show unnecessary technical settings.

### Screen 3 — Testimony Processing

Show:
- Transcription status.
- AI analysis status.
- Clarification questions.
- Reference image previews.
- Video generation progress.

The witness should only interact with the clarification questions and required input fields.

### Screen 4 — Timeline Workspace

The main product screen.

Show:
- Shared chronological axis.
- Separate witness lanes.
- Event cards.
- Conflict markers.
- Supporting material indicators.
- Video indicators.

Primary interactions:
- Select event.
- Expand event.
- Filter by witness.
- Switch timeline view.
- Open associated video.
- Open supporting material.
- Compare selected witnesses.

### Screen 5 — Event Detail Panel

Display:
- Event title.
- Brief description.
- Associated witnesses.
- Individual witness descriptions.
- Time information.
- Conflict status.
- Supporting material.
- Generated videos.
- Source excerpts.

Keep the default panel compact.

### Screen 6 — Update Approval

Show:
- Summary of proposed changes.
- New events.
- Updated event relationships.
- New conflicts.
- Added videos.
- Added supporting references.

Primary button: Approve Update.

Secondary actions: Review Details and Reject.

### Screen 7 — Witness Comparison

Show two or more selected witness descriptions side by side.

Highlight differences without declaring which account is correct.

### Screen 8 — Role-Based Presentation View

Provide a simplified view for jury presentation.

It should only show materials authorized for presentation.

Hide operator controls and technical processing information.

## 11.4 Visual Design Direction

Use a professional, neutral interface.

Recommended characteristics:
- Light or dark neutral background.
- High-contrast typography.
- Restrained accent colours.
- Clear separation between witness lanes.
- Compact event cards.
- Consistent spacing.
- Minimal decorative elements.

Avoid:
- Excessive gradients.
- Unnecessary animations.
- Large numbers of icons.
- Dense legal dashboards.
- Overly technical terminology.
- Too many buttons.
- Unnecessary modal windows.

Suggested semantic status colours:
- Blue: witness or source information.
- Green: corroborated descriptions.
- Amber: uncertainty or pending review.
- Red: conflicting descriptions.
- Grey: unknown or not observed.

Colour must always be accompanied by a label or icon.

---

# 12. ROLE-BASED ACCESS AND PERMISSIONS

The platform must separate access to the case information from permission to modify the approved timeline.

Suggested roles:

| Capability | Operator | Judge | Lawyer | Jury |
|---|---|---|---|---|
| Submit testimony | Yes | No | No | No |
| Process testimony | Yes | No | No | No |
| Review proposed updates | Yes | Optional | No | No |
| Approve timeline updates | Yes | Authorized role only | No | No |
| View complete timeline | Yes | Yes | Yes | Presentation-approved only |
| Inspect source material | Yes | Yes | Authorized access | As permitted |
| View generated videos | Yes | Yes | Yes | Approved videos |
| Edit original testimony | No silent edits | No | No | No |
| Modify approved timeline directly | No | No | No | No |
| View version history | Yes | Yes | Authorized access | No |

For the prototype, implement at least:
- Operator.
- Read-only case viewer.

The judge, lawyer and jury experiences can initially share a read-only interface with configurable access restrictions.

Do not spend excessive development time building a complete institutional permission-management system.

All sensitive operations must be enforced by the backend, not merely hidden in the frontend.

---

# 13. TECHNICAL ARCHITECTURE

## 13.1 Recommended Stack

The stack should prioritize low cost, implementation speed and ease of integration.

### Frontend
- React.
- Next.js.
- TypeScript.
- Tailwind CSS.
- A component library such as shadcn/ui.
- React Flow for interactive graph or timeline relationships, if useful.
- A timeline-oriented custom component for the main chronological view.

### Backend
- Python.
- FastAPI.
- Pydantic.
- SQLAlchemy.

### Database
- PostgreSQL.

For the hackathon prototype, PostgreSQL is sufficient for the main data model.

A separate graph database is not required.

Use relational tables and explicit event relationship records.

### Background Processing
Use a simple background-job mechanism.

Options:
- FastAPI background tasks for lightweight development.
- Redis and Celery/RQ if asynchronous processing becomes more complex.

Video generation must not block normal HTTP requests.

### File Storage
Use an S3-compatible storage provider or a suitable low-cost storage service.

Store:
- Audio.
- Reference images.
- Generated videos.
- Other supporting attachments.

Keep file metadata in PostgreSQL.

### AI Integrations
Use provider abstraction for:
- LLMs.
- Speech-to-text.
- Vision analysis.
- Video generation.

The application must not depend on one model provider.

### Deployment
Use low-cost hosting suitable for a demonstration.

Separate:
- Frontend.
- Backend.
- Database.
- File storage.

Do not introduce unnecessary infrastructure.

## 13.2 Architecture Diagram

Witness Audio / Transcript / Reference Images

↓

Testimony Intake API

↓

Speech-to-Text Service

↓

Testimony Analysis Agent

↓

Scene-Focused Clarification Agent

↓

Structured Scene Specification

↓

Video Generation Provider

↓

Event Extraction and Correlation Engine

↓

Proposed Timeline Update

↓

Operator Approval

↓

Central Case Timeline Database

↓

Timeline UI / Witness Comparison / Video Viewer

## 13.3 Recommended Backend Structure

Suggested folder structure:

backend/
- app/
  - main.py
  - api/
    - routes/
      - cases.py
      - witnesses.py
      - testimonies.py
      - media.py
      - events.py
      - timeline.py
      - approvals.py
  - core/
    - config.py
    - security.py
    - permissions.py
  - models/
    - case.py
    - witness.py
    - testimony.py
    - media_asset.py
    - event.py
    - observation.py
    - conflict.py
    - timeline_version.py
    - timeline_update.py
  - schemas/
  - services/
    - transcription_service.py
    - testimony_analysis_service.py
    - clarification_service.py
    - image_analysis_service.py
    - scene_generation_service.py
    - video_generation_service.py
    - event_extraction_service.py
    - event_correlation_service.py
    - conflict_detection_service.py
    - timeline_service.py
    - approval_service.py
    - storage_service.py
  - providers/
    - llm/
    - speech/
    - vision/
    - video/
  - workers/
  - tests/

frontend/
- app/
- components/
  - timeline/
  - witnesses/
  - events/
  - media/
  - approvals/
  - layout/
- hooks/
- services/
- types/
- utils/

.kiro/
- specs/
- steering/
- hooks/
- agents/

## 13.4 Architecture Principles

- Keep business logic separate from API routes.
- Keep AI provider integrations separate from core application logic.
- Validate all AI outputs.
- Use stable IDs for events and observations.
- Preserve original inputs.
- Store generation metadata.
- Use background processing for long-running tasks.
- Avoid unnecessary microservices.
- Use database transactions for timeline approvals.
- Make operations idempotent where appropriate.

---

# 14. DATABASE DESIGN

The database must support multiple cases, witnesses, testimonies, events, supporting materials, videos and timeline versions.

## 14.1 Core Entities

### Case

Fields:
- id
- title
- description
- created_at
- updated_at
- status

### User

Fields:
- id
- name
- email
- password_hash or external authentication identifier
- role
- created_at

### Case Membership

Fields:
- id
- case_id
- user_id
- role
- permissions

### Witness

Fields:
- id
- case_id
- display_name or assigned identifier
- created_at

Use witness identifiers in the UI where possible.

Avoid exposing unnecessary personal information.

### Testimony

Fields:
- id
- case_id
- witness_id
- original_audio_asset_id
- transcript
- submitted_at
- processing_status
- transcript_version
- created_at

### Media Asset

Fields:
- id
- case_id
- witness_id, if applicable
- testimony_id, if applicable
- asset_type
- storage_key
- filename
- MIME type
- file_size
- source_type
- uploaded_at
- metadata

Possible asset types:
- `audio`
- `reference_image`
- `document`
- `generated_video`
- `transcript_export`
- `other`

### Scene Specification

Fields:
- id
- testimony_id
- version
- structured_data
- source_references
- created_at
- model_metadata

### Event

Fields:
- id
- case_id
- title
- summary
- temporal_data
- location_data
- created_at
- updated_at

### Observation

An observation connects a witness's account to an event.

Fields:
- id
- event_id
- testimony_id
- witness_id
- description
- source_excerpt
- source_type
- certainty
- temporal_data
- spatial_data
- created_at

A single event can have multiple observations from different witnesses.

### Event Relationship

Fields:
- id
- source_event_id
- target_event_id
- relationship_type
- confidence
- explanation
- source_references

### Conflict

Fields:
- id
- case_id
- related_event_ids
- involved_observation_ids
- conflict_type
- description
- status
- created_at

### Inference

Fields:
- id
- case_id
- related_event_ids
- description
- supporting_observation_ids
- assumptions
- confidence
- status

### Timeline Version

Fields:
- id
- case_id
- version_number
- approved_by
- approved_at
- change_summary
- snapshot_reference

### Timeline Update

Fields:
- id
- case_id
- originating_testimony_id
- proposed_changes
- status
- created_at
- reviewed_by
- reviewed_at

### Audit Log

Fields:
- id
- case_id
- user_id
- action
- target_type
- target_id
- timestamp
- metadata

## 14.2 Important Data Relationships

- One case has multiple witnesses.
- One witness may submit one or more testimonies.
- One testimony can have multiple media assets.
- One testimony produces one or more scene specification versions.
- One testimony can describe multiple events.
- One event can have observations from multiple testimonies.
- One event can have multiple supporting materials.
- One event may be associated with multiple generated videos.
- Multiple events can be connected through temporal or contextual relationships.
- A timeline update can introduce several changes.
- Every approved timeline update produces a new version.

Do not store all case information inside one large JSON field.

Use structured relational records for the important entities.

JSON fields are appropriate for flexible AI-generated scene attributes and metadata.

---

# 15. API DESIGN

Suggested API endpoints.

## Cases

POST /api/cases

GET /api/cases

GET /api/cases/{case_id}

## Witnesses

POST /api/cases/{case_id}/witnesses

GET /api/cases/{case_id}/witnesses

GET /api/witnesses/{witness_id}

## Testimonies

POST /api/witnesses/{witness_id}/testimonies

GET /api/testimonies/{testimony_id}

POST /api/testimonies/{testimony_id}/transcribe

POST /api/testimonies/{testimony_id}/analyse

## Reference Materials

POST /api/testimonies/{testimony_id}/media

GET /api/testimonies/{testimony_id}/media

## Clarification

GET /api/testimonies/{testimony_id}/clarification

POST /api/testimonies/{testimony_id}/clarification/respond

## Scene Generation

POST /api/testimonies/{testimony_id}/generate-video

GET /api/testimonies/{testimony_id}/generation-status

## Timeline

GET /api/cases/{case_id}/timeline

GET /api/cases/{case_id}/timeline/versions

GET /api/cases/{case_id}/timeline/versions/{version_id}

## Event Details

GET /api/events/{event_id}

GET /api/events/{event_id}/observations

GET /api/events/{event_id}/media

## Event Comparison

GET /api/cases/{case_id}/comparisons

## Proposed Updates

GET /api/cases/{case_id}/updates/pending

GET /api/updates/{update_id}

POST /api/updates/{update_id}/approve

POST /api/updates/{update_id}/reject

## Audit

GET /api/cases/{case_id}/audit

Use appropriate authentication and authorization checks for every endpoint.

Use WebSockets or Server-Sent Events for processing status and timeline update notifications where useful.

Polling is acceptable for the initial prototype if it is simpler and reliable.

---

# 16. AI IMPLEMENTATION

## 16.1 AI Design Philosophy

Do not create one enormous prompt that performs every task.

Use separate, focused AI operations with validated outputs.

Recommended logical components:

1. Transcription.
2. Testimony extraction.
3. Reference image analysis.
4. Clarification question generation.
5. Scene specification generation.
6. Event extraction.
7. Event correlation.
8. Conflict detection.
9. Timeline update generation.

These can initially use the same LLM provider.

They should remain logically separated in the codebase.

## 16.2 Testimony Extraction Prompt

Role: Extract structured scene information from an individual witness account.

Instructions:

- Extract only information supported by the transcript.
- Preserve the witness's wording where useful.
- Identify people, objects, actions, locations and temporal references.
- Distinguish direct observations from explicit inferences made by the witness.
- Do not invent details.
- Identify missing or ambiguous scene information.
- Return structured JSON.
- Include source excerpts for extracted claims.

## 16.3 Image Analysis Prompt

Role: Analyse reference images supplied for scene construction.

Instructions:

- Describe visible environmental features.
- Identify relevant objects and spatial arrangements.
- Do not infer events that are not visible.
- Do not assume the image depicts the incident itself.
- Distinguish visible attributes from interpretations.
- Return structured JSON.
- Reference the supplied image ID for every extracted visual attribute.

## 16.4 Clarification Agent Prompt

Role: Collect information needed to generate an illustrative video of the witness's account.

Instructions:

- Review the entire testimony and available reference material.
- Ask only scene-relevant questions.
- Ask one question at a time.
- Do not repeat answered questions.
- Do not conduct legal cross-examination.
- Do not ask questions about credibility, motive or guilt.
- Do not suggest answers.
- Accept uncertainty and unanswered questions.
- Stop when enough information exists to construct the scene.
- Never invent details to complete the scene.

## 16.5 Scene Specification Prompt

Role: Convert testimony and reference analysis into structured video-generation instructions.

Instructions:

- Include explicitly described events and visual details.
- Use reference images appropriately.
- Preserve unknown information.
- Use generic visual representations for unspecified people and objects.
- Preserve the original event sequence where established.
- Do not introduce additional actions.
- Do not invent facial features, clothing or object details.
- Identify approximate spatial relationships.
- Label estimated geometry and timing.
- Return a validated structured representation.

## 16.6 Event Correlation Prompt

Role: Compare newly extracted events against existing case events.

Instructions:

- Determine whether events may refer to the same occurrence.
- Consider actors, actions, objects, location and timing.
- Do not merge events based on text similarity alone.
- Preserve conflicting descriptions as separate observations.
- If uncertain, propose a possible relationship rather than a definitive merge.
- Return event matching explanations and source references.
- Do not determine which witness is correct.

## 16.7 Conflict Detection Prompt

Role: Identify potentially incompatible or differing descriptions across observations.

Instructions:

- Compare observations linked to the same or related events.
- Identify the precise difference.
- Include supporting source excerpts.
- Distinguish direct contradictions from differences in perspective or incomplete observation.
- Do not assess credibility.
- Do not resolve the conflict.
- Do not assume a witness is wrong.
- Return structured conflict records.

## 16.8 Timeline Update Prompt

Role: Prepare proposed modifications to the case timeline.

Instructions:

- Use the existing approved timeline and new testimony analysis.
- Propose new event nodes where necessary.
- Propose additional observations for existing events.
- Propose event relationships only when supported.
- Preserve all original witness accounts.
- Include new generated video and supporting material references.
- Identify new conflicts and inferences.
- Never delete original testimony or overwrite source records.
- Return a structured update summary and machine-readable changes.

The operator, not the LLM, performs the approval action.

---

# 17. VIDEO AND AI PROVIDER STRATEGY

The project has a limited budget.

Do not build the MVP around expensive model usage.

## 17.1 Provider Abstraction

Create interfaces for:

- LLM provider.
- Speech-to-text provider.
- Vision provider.
- Video-generation provider.

Each provider should be replaceable through configuration.

Do not hardcode provider-specific model assumptions into the business logic.

## 17.2 Development Mode

Create a mock mode that can:

- Return sample transcripts.
- Return sample testimony extraction.
- Generate sample clarification questions.
- Return sample scene specifications.
- Return a sample video asset.
- Produce deterministic event correlation results.

Mock mode is essential for testing without paying for every external API request.

## 17.3 Model Selection

Before integrating a provider:

- Verify the current API documentation.
- Verify model availability.
- Verify image-conditioning support.
- Verify pricing.
- Verify generation duration limits.
- Verify commercial-use terms.
- Verify output storage and retrieval methods.

Do not invent API endpoints or model identifiers.

## 17.4 Budget Strategy

Prioritize spending in this order:

1. Core application functionality.
2. Reliable speech-to-text.
3. Structured LLM analysis.
4. Reference image analysis.
5. A limited number of video generations.

Avoid:
- Generating multiple alternative videos for every witness.
- Regenerating videos after every timeline update.
- Expensive photorealistic 3D rendering.
- Paid graph database infrastructure.
- Multiple redundant LLM calls for the same information.

## 17.5 3D Scene Scope

A complete 3D reconstruction is not an MVP requirement.

The initial prototype should use:
- 2D chronological timeline.
- Witness lanes.
- Event cards.
- Optional simple spatial illustrations.
- Individual generated videos.

If time and budget permit, a basic 3D scene can be added later.

Do not make the project's successful operation dependent on a full 3D environment.

---

# 18. SECURITY, PRIVACY AND RELIABILITY

The application processes sensitive testimony and potentially sensitive crime-scene material.

Even though the hackathon prototype may use fictional demonstration data, the architecture should follow privacy-conscious practices.

## 18.1 Data Protection

- Authenticate users.
- Enforce case-level permissions.
- Restrict access to original audio.
- Restrict access to reference material.
- Avoid exposing private storage URLs publicly.
- Validate file uploads.
- Apply file-size limits.
- Use secure storage.
- Avoid logging complete sensitive transcripts unnecessarily.

## 18.2 Original Source Preservation

Original testimony audio must remain unchanged.

Original transcript versions must be preserved.

Clarification responses must be stored separately.

Generated videos must be stored separately from original media.

Never silently replace original source material with AI-generated or edited content.

## 18.3 Auditability

Record:
- Testimony submission.
- Transcription generation.
- AI analysis.
- Clarification responses.
- Video generation.
- Timeline proposals.
- Operator approval or rejection.
- Version creation.
- Access-controlled administrative changes.

## 18.4 Legal and Ethical Boundaries

The platform is a demonstrative visualization and case-organization tool.

It must not claim:
- That a generated video is a factual reconstruction.
- That an AI inference is a verified fact.
- That corroboration proves an event occurred.
- That a witness is credible or dishonest.
- That a conflict proves a witness is lying.
- That the generated output is automatically admissible in court.

Courtroom use, evidence handling and presentation permissions depend on applicable jurisdiction and judicial procedure.

Use fictional data in the hackathon demonstration.

---

# 19. DEVELOPMENT PHASES

The project should be implemented in manageable phases.

Do not attempt to implement every module simultaneously. After every phase stop and ask me for validation or further correction.

## Phase 1 — Foundation

- Create repository.
- Set up frontend and backend.
- Configure database.
- Create authentication.
- Implement cases.
- Implement witnesses.
- Implement testimony records.
- Implement file upload.
- Create basic application layout.

Deliverable: A working application where a case operator can create a case, add witnesses and upload testimonies.

## Phase 2 — Testimony Processing

- Integrate speech-to-text.
- Store transcripts.
- Implement structured testimony extraction.
- Implement reference image uploads.
- Implement image analysis.
- Implement clarification workflow.

Deliverable: An individual witness's testimony can be converted into structured scene data.

## Phase 3 — Individual Video Generation

- Create scene specification schema.
- Integrate a video-generation provider.
- Implement asynchronous jobs.
- Store generated videos.
- Link videos to witness testimonies.
- Implement video playback.

Deliverable: A witness account can produce a corresponding illustrative video.

## Phase 4 — Event Timeline

- Implement event extraction.
- Create event and observation models.
- Implement chronological ordering.
- Build witness lanes.
- Implement event cards.
- Implement event detail panels.
- Link videos and supporting materials.

Deliverable: One witness's events and video appear on a functional case timeline.

## Phase 5 — Multi-Witness Correlation

- Implement event matching.
- Implement observation linking.
- Implement temporal relationships.
- Implement conflict detection.
- Implement corroboration classification.
- Implement uncertainty handling.
- Implement witness comparison.

Deliverable: Multiple witnesses can contribute to the same timeline, including conflicting accounts.

## Phase 6 — Operator Approval and Versioning

- Implement proposed timeline updates.
- Create update summaries.
- Implement approval and rejection.
- Implement immutable source preservation.
- Implement timeline versions.
- Implement audit history.

Deliverable: The timeline updates through an operator approval workflow.

## Phase 7 — UI Refinement

- Simplify navigation.
- Improve timeline interaction.
- Implement role-based views.
- Improve loading and error states.
- Add useful filters.
- Improve responsive behaviour.
- Ensure the interface is not cluttered.

Deliverable: A polished and understandable product experience.

## Phase 8 — Testing and Deployment

- Test all workflows.
- Verify permissions.
- Test provider failures.
- Test multi-witness correlation.
- Verify timeline approval.
- Deploy application.
- Publish GitHub repository.
- Record demonstration video.
- Prepare Devpost submission.

---

# 20. MVP REQUIREMENTS

The hackathon prototype must demonstrate the following complete workflow.

## Required Demonstration Scenario

Create a fictional incident involving at least two witnesses.

### Witness 1

Witness 1 submits a testimony describing:

- A car approaching a shop.
- A person exiting the car.
- An argument.
- A physical confrontation.
- The person leaving.

The system:
- Transcribes the testimony.
- Extracts the events.
- Asks relevant clarification questions.
- Accepts crime-scene reference images.
- Generates an illustrative video.
- Adds the events to the case timeline.

The operator approves the first update.

### Witness 2

Witness 2 submits a testimony describing the same incident.

Their account:
- Confirms some events.
- Provides additional information.
- Describes at least one event differently.

The system:
- Analyses the second testimony.
- Extracts its events.
- Identifies possible relationships with existing events.
- Links observations where appropriate.
- Identifies a conflicting description.
- Generates a separate video for Witness 2.
- Creates a proposed timeline update.

The operator sees a summary of the changes and approves them.

### Final Demonstration

The operator opens the combined timeline.

They can:
- View both witness lanes.
- See shared event nodes.
- Inspect the conflicting descriptions.
- Open Witness 1's video.
- Open Witness 2's video.
- Inspect relevant reference materials.
- Open individual event details.
- Switch to an individual witness view.
- Review the updated timeline version.

This must work end to end.

## MVP Acceptance Criteria

The prototype is considered functional when:

1. A case can be created.
2. Multiple witnesses can be registered.
3. Audio testimony can be submitted.
4. A transcript can be generated or loaded in mock mode.
5. Reference images can be uploaded.
6. Testimony analysis returns structured scene data.
7. Clarification questions can be generated and answered.
8. A scene specification can be produced.
9. An illustrative video can be generated or simulated through mock mode.
10. Events can be extracted.
11. Events can be associated with multiple witness observations.
12. Events can be displayed chronologically.
13. Conflicting descriptions can be identified.
14. Supporting materials can be attached to events.
15. A proposed update can be generated.
16. An operator can approve or reject it.
17. Approved updates create timeline versions.
18. Original testimony remains preserved.
19. Users can inspect witness-specific videos.
20. The application can be deployed and demonstrated.

A real video-generation integration should be included if technically and financially feasible. However, the application must remain demonstrable even if the external provider is unavailable.

---

# 21. TESTING REQUIREMENTS

## 21.1 Functional Testing

Test:
- Case creation.
- Witness registration.
- Audio upload.
- Transcript storage.
- Image upload.
- Clarification responses.
- Video generation.
- Event extraction.
- Event matching.
- Timeline display.
- Update approval.
- Version history.

## 21.2 AI Testing

Test cases should include:

- Two witnesses describing the same event using different words.
- Two witnesses describing different events with similar words.
- Directly conflicting actions.
- Different descriptions of the same person's appearance.
- Approximate timestamps.
- Missing event transitions.
- Ambiguous pronouns.
- Incomplete testimony.
- Witness uncertainty.
- Images that provide context but do not establish the incident.

The system should preserve uncertainty rather than invent answers.

## 21.3 Timeline Testing

Verify:
- Events are not duplicated unnecessarily.
- Uncertain matches are not automatically merged.
- Conflicts are linked to appropriate observations.
- Timeline order reflects the available temporal information.
- New testimony does not delete old observations.
- Approved versions are preserved.
- Rejected updates do not alter the approved timeline.

## 21.4 Provider Failure Testing

Simulate:
- Transcription failure.
- Vision analysis failure.
- LLM timeout.
- Video-generation failure.
- Storage failure.
- Duplicate requests.
- Invalid AI output.

The application must provide understandable feedback and recover where possible.

---

# 22. KIRO DEVELOPMENT REQUIREMENTS

Kiro usage must be meaningful and documented.

The project should demonstrate more than simply asking Kiro to generate code.

## 22.1 Spec-Driven Development

Create Kiro specifications for:

1. Project foundation and authentication.
2. Testimony intake and processing.
3. Multimodal analysis and clarification.
4. Individual video generation.
5. Event extraction and correlation.
6. Chronological timeline.
7. Operator approval and versioning.
8. UI and role-based access.

Each spec should contain:
- Requirements.
- User stories.
- Acceptance criteria.
- Technical design.
- Implementation tasks.

## 22.2 Steering Documents

Recommended steering documents:

- `product.md`
- `tech.md`
- `architecture.md`
- `ai-behaviour.md`
- `ui-ux.md`
- `security.md`
- `testing.md`

These should explain:
- Project purpose.
- Architecture.
- Technology decisions.
- Coding conventions.
- AI limitations.
- Source attribution requirements.
- UI principles.
- Security expectations.

## 22.3 Custom Kiro Agents

Potential agents:

**AI Pipeline Agent**
- Implements and tests AI provider integrations.
- Maintains structured output schemas.
- Verifies model output validation.

**Timeline and Data Agent**
- Works on event extraction.
- Implements event correlation.
- Maintains database consistency.
- Tests chronological relationships.

**Frontend and UX Agent**
- Implements the timeline interface.
- Follows the UI steering document.
- Avoids unnecessary controls.
- Tests user workflows.

**Testing Agent**
- Creates functional and integration tests.
- Tests edge cases.
- Checks acceptance criteria.
- Identifies regressions.

Use these only where they provide real value.

## 22.4 Agent Hooks

Potential hooks:

- Run formatting and linting after relevant file changes.
- Run backend tests after service changes.
- Validate Pydantic schemas.
- Check frontend TypeScript errors.
- Run integration tests before commits.

## 22.5 MCP

Investigate useful MCP integrations where appropriate.

Potential uses:
- Database inspection.
- Documentation retrieval.
- Browser testing.
- Repository workflows.

Do not add MCP merely to increase the number of tools.

## 22.6 Kiro Usage Documentation

Maintain a record of:
- Which Kiro tools were used.
- Which specifications were created.
- Which hooks were implemented.
- Which custom agents were used.
- What development work they accelerated or improved.
- Which issues were identified through Kiro-assisted testing.

This information will be needed for the Devpost project description.

---

# 23. DEMONSTRATION AND SUBMISSION PLAN

## 23.1 Three-Minute Demo Structure

**0:00–0:20 — Problem**

Explain why understanding multiple witness accounts is difficult.

**0:20–0:45 — Witness 1**

Show testimony submission, transcription and clarification.

**0:45–1:10 — Individual Video**

Show the generated video and reference image usage.

**1:10–1:30 — Timeline Update**

Show Witness 1's events appearing in the chronological timeline.

**1:30–2:00 — Witness 2**

Submit a second testimony and demonstrate event correlation.

**2:00–2:25 — Conflict Detection**

Show a difference between the two accounts.

**2:25–2:45 — Operator Approval**

Show the proposed update and approval action.

**2:45–3:00 — Final Product**

Show the combined timeline, witness comparison and video access.

## 23.2 Submission Checklist

- Functional deployed application.
- Public GitHub repository.
- Open-source licence.
- `.kiro` directory committed at root.
- README with installation instructions.
- Environment variable example.
- Database setup instructions.
- Public YouTube demo under three minutes.
- Devpost description.
- Frankenstein category selected.
- Kiro usage explanation.
- Test account credentials and testing instructions, if required.

---

# 24. IMPLEMENTATION INSTRUCTIONS FOR THE DEVELOPMENT LLM

You are responsible for implementing this project from the existing repository.

You have access to the project's development context and the Kiro environment.

Treat this document as the primary product specification.

## 24.1 First Steps

Before writing code:

1. Inspect the existing repository.
2. Identify the current project structure.
3. Identify existing code and dependencies.
4. Determine what is already implemented.
5. Identify missing functionality.
6. Read the Kiro steering documents and specifications.
7. Create or update the Kiro specifications based on this document.
8. Propose a phased implementation plan.

Do not overwrite working code without understanding its purpose.

Do not assume the repository is empty.

## 24.2 Implementation Priorities

Implement in this order:

1. Application foundation.
2. Case and witness management.
3. Testimony intake.
4. Transcription and structured extraction.
5. Reference image upload and analysis.
6. Clarification questions.
7. Scene specification.
8. Individual video generation.
9. Event extraction.
10. Multi-witness event correlation.
11. Chronological timeline.
12. Conflict detection.
13. Proposed timeline updates.
14. Operator approval.
15. Versioning.
16. UI refinement.

The central timeline must not be postponed until the end.

Build a working version with one witness first, then extend it to multiple witnesses.

## 24.3 Code Quality

- Use clear, maintainable code.
- Use TypeScript on the frontend.
- Use Python type hints.
- Use Pydantic for backend validation.
- Use SQLAlchemy for database access.
- Keep services modular.
- Avoid unnecessary abstractions.
- Avoid excessive dependencies.
- Handle errors explicitly.
- Add tests for important business logic.
- Keep environment variables outside source code.

## 24.4 AI Reliability

Never trust raw LLM output.

Validate:
- JSON structure.
- Event identifiers.
- Witness references.
- Media references.
- Temporal relationships.
- Required fields.
- Source attribution.

If model output is invalid, retry within a controlled limit or return a clear processing error.

Do not silently convert invalid output into fabricated data.

## 24.5 Data Integrity

The following are non-negotiable:

- Original audio is immutable.
- Original transcript versions are preserved.
- Clarification responses are stored independently.
- Videos remain linked to their source testimony.
- Observations remain linked to their source excerpts.
- Conflicts are not silently resolved.
- Inferences remain explicitly labelled.
- Timeline changes require operator approval.
- Approved timeline versions are preserved.

## 24.6 UI Requirements

The interface must be:
- Clean.
- Interactive.
- Professional.
- Easy to understand.
- Minimal in unnecessary controls.
- Consistent.
- Responsive.

Do not turn the main timeline into a dense technical dashboard.

Use progressive disclosure.

Prioritize the combined chronological timeline as the primary workspace.

## 24.7 Budget Constraints

Assume a limited hackathon budget.

- Prefer inexpensive models.
- Use mock providers during development.
- Avoid expensive video generation during testing.
- Cache completed outputs.
- Use a simple PostgreSQL data model.
- Avoid unnecessary cloud infrastructure.
- Do not implement full 3D reconstruction as an MVP dependency.

## 24.8 Delivery Expectations

At the end of each phase:

1. Ensure the application runs.
2. Test the implemented functionality.
3. Fix errors before proceeding.
4. Update documentation.
5. Record remaining limitations.
6. Commit meaningful changes.

Do not implement the entire application in one enormous code-generation step.

Build incrementally and keep the application in a working state.

---

# 25. FINAL PRODUCT DEFINITION

The final hackathon prototype should demonstrate a system in which multiple witnesses independently submit testimonies, receive scene-focused clarification where necessary, and obtain individual illustrative video representations of their accounts.

The platform extracts events from each testimony and incrementally organizes them into a shared chronological case timeline.

The timeline contains:

- Chronological events.
- Separate witness observations.
- Supporting material references.
- Individual illustrative videos.
- Corroborating descriptions.
- Conflicting accounts.
- Uncertain details.
- AI-generated inferences.
- Version history.

As new witnesses testify, the AI proposes additions and changes to the timeline. A case operator reviews and approves these updates before they enter the approved timeline.

Judges and lawyers can explore the detailed case representation, while the jury can access an appropriately controlled presentation view.

The system does not decide what happened. It provides an organized, transparent and visual representation of the information available from multiple accounts.

**The central product is the live, multi-witness chronological case timeline. Individual testimony analysis and video generation are the processes that continuously populate it.**

**The defining principle is source-linked visualization without automated factual conclusions.**