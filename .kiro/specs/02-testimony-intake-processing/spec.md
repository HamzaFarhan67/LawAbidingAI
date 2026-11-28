# 02 — Testimony Intake and Processing

## Context

A witness testimony enters through live browser recording, an uploaded audio file, or a
pasted transcript (testing/fallback). The original is preserved forever; machine output is
additive.

## Requirements

- R1. Intake supports: browser recording (MediaRecorder), audio upload, and transcript paste.
- R2. Audio is stored as an immutable asset; recording MIME (`audio/webm`) accepted.
- R3. Transcription is asynchronous, returns `202`, and records a `processing_job`.
- R4. Transcript is stored as version 1 (`is_original=true`).
- R5. Operator corrections create new `transcript_versions` rows; original text never changes.
- R6. Processing status is explicit and pollable:
  `uploaded → transcribing → transcribed → analysing → awaiting_clarification →
   ready_for_generation → generating → completed`, plus `*_failed` with a reason.
- R7. Retry is available for failed transcription/analysis, bounded by attempt count.
- R8. Duplicate submissions are prevented via `Idempotency-Key` and active-job guard.
- R9. Mock speech provider returns deterministic fixture transcripts selected by
  `scenario_key` or keyword match.

## User stories

- As an operator I can record a witness in the browser and submit it.
- As an operator I can paste a transcript when audio is unavailable.
- As an operator I can read the transcript and fix obvious errors without losing the original.
- As an operator I can retry a failed transcription.
- As a viewer I cannot trigger transcription or see processing controls.

## Acceptance criteria

- Submitting transcript-only text creates a testimony with `transcript_version=1` and status
  `transcribed`, no audio required.
- Submitting audio enqueues transcription; polling shows `transcribing` then `transcribed`.
- The transcript text matches the mock fixture for `scenario_key=shop-w1`.
- Adding a correction creates v2 with `is_original=false`; v1 text is byte-identical.
- A failing speech provider (test double) sets `transcription_failed`, keeps the audio asset,
  and exposes retry; retry increments `attempts` and can succeed.
- Two rapid `POST /transcribe` calls create only one active job.
- `GET /testimonies/{id}` returns status, timestamps, transcript versions and audio asset id.
- Viewer calls to `/transcribe` and transcript-correction return 403.

## Technical design

- `services/transcription_service.py` orchestrates: load testimony → provider → save version
  → status update → audit.
- `providers/speech/{base,mock,live}.py`; `SpeechResult{text, language?, segments?, provider,
  model, duration_seconds?}`.
- Job runner in `workers/jobs.py`: `enqueue(job_type, testimony_id)`, guarded by
  `(testimony_id, job_type, status in queued|running)`.
- Status transitions centralised in `services/testimony_state.py` with an allowed-transition
  map; invalid transitions raise `409`.
- Transcript correction endpoint: `POST /api/testimonies/{id}/transcript-corrections`.
- Frontend intake wizard: `app/(app)/cases/[caseId]/intake/page.tsx` with steps and a
  recording hook `useRecorder`.
- Processing screen polls `GET /api/testimonies/{id}` every 1.5 s while status is active.

## Tasks

1. Testimony state machine + status enum.
2. Job table/service + retry semantics.
3. Speech provider interface + mock fixtures for demo scenarios.
4. Transcribe endpoint + worker.
5. Transcript version model/endpoints; correction form.
6. Intake wizard UI with recorder, upload, paste fallback.
7. Processing screen with status stepper and transcript viewer.
8. Tests: status transitions, immutability, idempotency, retry, permissions.

## Out of scope

Speaker diarisation, automatic transcription-error detection, audio transcoding, waveform
editing.

## Risks

- Browser recording MIME varies; accept what MediaRecorder produces and store it as-is.
- Long audio could exceed provider limits; cap duration/size and show a clear error.
