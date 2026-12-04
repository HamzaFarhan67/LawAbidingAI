# Submission Checklist

Use this before submitting or presenting LawAbidingAI.

## 1. Repository readiness

- [ ] `main` is pushed and clean (`git status -sb`).
- [ ] No `.env`, database, media, `node_modules`, or `backend/var` content is committed.
- [ ] Demo seed is idempotent: `cd backend && uv run python -m app.db.seed`.
- [ ] Demo accounts work: `operator@example.com / operator123`,
      `viewer@example.com / viewer123`.
- [ ] `.kiro/steering/` and `.kiro/specs/` are present and tracked.
- [ ] `README.md`, `DESIGN.md`, and `docs/` describe the code that is actually present.

## 2. Quality gates

Run from the repository root:

```powershell
cd backend
uv sync
uv run ruff check app tests
uv run pytest
```

```powershell
cd ..\frontend
npm ci
npm run typecheck
npm run lint
npm run build
```

Expected: all tests pass, ruff clean, typecheck clean, lint has only the three known font
warnings in `app/layout.tsx`, production build succeeds.

## 3. Runtime smoke test

Start the backend and frontend, then:

```powershell
cd backend
uv run python ../scripts/demo_smoke.py --case-title "Shop Forecourt"
```

The script checks health, sign-in, case access, witnesses/testimonies and the
presentation-filtered timeline. It never writes data.

## 4. Three-minute demo flow

1. **Sign in as operator** and open **Incident A - Shop Forecourt**.
2. Open **W001** → **Add testimony** → use the sample transcript → submit.
3. **Analyse**, answer the scene question, build the **scene specification**.
4. Open **POV Studio** → **Generate witness POV** → show the labelled illustrative clip.
   - Mock mode renders an MP4 locally with FFmpeg.
   - Live mode uses OpenRouter + HeyGen at 8 seconds, 480p.
5. **Extract events**, then **Correlate events**.
6. Open **Timeline**: proposed rows for the operator, witness lanes, source excerpts.
7. Open **Review** → approve W001's update → V1 is created.
8. Mark the current clip **Approve for presentation** in POV Studio.
9. Repeat for W002, approve V2. Point out corroboration and the punch/push, north/east
   differences.
10. Open **Present**: one approved event at a time, attributed excerpts, cleared clip, arrows
    to navigate. No review or processing controls are visible.
11. Open **History** to show that V1 is unchanged after V2.
12. Sign in as **viewer**: mutations are hidden and the backend returns `403` if attempted.

## 5. What to emphasise

- The product **organises accounts**; it does not decide what happened.
- Every event and scene attribute keeps its source, certainty and excerpt.
- Conflicts are shown with both accounts; they are not findings of false testimony.
- Operators approve timeline updates; approval is transactional and versioned.
- Presentation mode is narrower than the workspace: approved events and explicitly cleared
  clips only.
- AI output is validated by Pydantic contracts; mock providers make the demo deterministic.

## 6. Known limitations to disclose

- Approval is all-or-nothing per update.
- Two mutually dependent pending updates can block each other until one is rejected.
- Timeline ordering follows the witness-described sequence, not parsed absolute timestamps.
- Strong matches are display-time links; event rows are never physically merged.
- Judge/lawyer/jury roles currently behave as viewer; only operator/viewer are seeded.
- JWT is stored in `localStorage`; this is a prototype, not a hardened court deployment.
- The POV schematic and telemetry are illustrative; the generated MP4 is the real output.

## 7. Live provider configuration

Keep mock providers for the offline demo. For a live clip:

```text
PROVIDER_MODE=live
LLM_PROVIDER=mock
SPEECH_PROVIDER=mock
VIDEO_PROVIDER=openrouter
VIDEO_MODEL=heygen/heygen-video-1
OPENROUTER_API_KEY=...
OPENROUTER_VIDEO_DURATION=8
OPENROUTER_VIDEO_RESOLUTION=480p
OPENROUTER_VIDEO_ASPECT_RATIO=16:9
```

Restart the backend after editing `.env`; a running process keeps the old settings. HeyGen
supports 4, 6 and 8 seconds at 480p. A `402` means the OpenRouter key spending limit or
account credits need attention, not that the application is broken.

## 8. Deployment check

```powershell
copy .env.example .env
# set SECRET_KEY to a long random value
docker compose up --build
```

- Frontend: <http://localhost:3000>
- API health: <http://localhost:8000/api/health>
- Migrations run automatically before Uvicorn starts.
- Media persists in the `backend_media` volume.
- `NEXT_PUBLIC_API_BASE_URL` is baked at frontend build time and must be reachable from the
  browser.
