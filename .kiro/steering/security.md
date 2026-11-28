# Security and Privacy Steering

## Threat posture

Hackathon prototype, but treat testimony, audio and imagery as sensitive. Follow the rules
even when using fictional demo data, so the architecture is defensible.

## Authentication

- Email + password, hashed with bcrypt (passlib).
- `POST /api/auth/login` returns a short-lived signed JWT.
- Seeded demo accounts only for the hackathon (`operator@demo.local`, `viewer@demo.local`).
- Passwords come from env/seed config, never hardcoded in committed source beyond the
  documented demo credentials in README.
- No anonymous access to case data.

## Authorisation

Enforced by FastAPI dependencies on every route, never only by hiding UI.

| Capability | Operator | Viewer |
|---|---|---|
| Create/edit case metadata | yes | no |
| Register witness | yes | no |
| Upload testimony / media | yes | no |
| Trigger processing / retry | yes | no |
| Answer clarification | yes | no |
| Trigger video generation | yes | no |
| View approved timeline | yes | yes |
| View proposed changes | yes | no |
| Approve / reject updates | yes | no |
| View version history | yes | yes |
| View full source audio | yes | configurable, default yes |
| Jury presentation view | yes | yes (filtered) |

- Case access requires a `case_membership` row.
- Judge/lawyer/jury map to viewer flags for now. Jury = `presentation_approved` only.
- Backend returns `403` for disallowed operations and `404` for cases the user cannot see.

## Media access

- Files live outside the web root.
- `GET /api/media/{asset_id}/content` checks membership and asset visibility, then streams
  with `Content-Disposition` and a safe MIME type.
- No public bucket URLs. Signed URLs only if an S3 provider is enabled, short-lived.
- Original audio, reference images and generated video are separate assets with separate
  metadata.

## Uploads

- Allowlist MIME + extension: audio `audio/webm|wav|mpeg|mp4`, images
  `image/jpeg|png|webp`.
- Enforce `MAX_UPLOAD_MB` and `MAX_IMAGES_PER_TESTIMONY`.
- Verify magic bytes, not just the declared content type.
- Store SHA-256; reject or dedupe identical uploads per testimony.
- Never execute or render uploaded SVG/HTML.

## Immutability

- Audio: write-once; no update endpoint.
- Transcript: correction rows appended; original text never overwritten.
- Clarification answers: append-only.
- Generated video: stored as a new asset; regeneration creates a new attempt, old output kept.
- Approved events are never edited directly; changes flow through a new pending update.

## Audit

Append-only `audit_logs`: login (optional), testimony submitted, transcript created,
analysis completed, clarification answered, video requested/completed/failed, update
proposed, approved, rejected, version created.

Each entry: actor, action, target type/id, timestamp, small metadata. No transcript bodies.

## Privacy

- Do not log transcript or answer text at info level.
- Do not include audio/reference bytes in error reports.
- UI shows witness identifiers (`W001`) by default; names are optional display labels.
- Provide a clear notice that the demo uses fictional data.

## Legal boundaries surfaced in UI

- Persistent footer/notice: "Illustrative visualisation — not a reconstruction of the
  incident. This platform organises accounts; it does not determine what happened."
- Generated video overlay/caption.
- No admissibility claims anywhere.
- No credibility scoring, no "truth" indicators.

## Secrets

- `.env` git-ignored; `.env.example` committed.
- `SECRET_KEY` required in non-dev environments; app refuses to start with the default.
- No provider keys in frontend code or in the repository.

## Deployment checks

- CORS limited to the known frontend origin.
- HTTPS only.
- Debug off.
- Database credentials via env.
- Storage directory writable but not publicly served.
