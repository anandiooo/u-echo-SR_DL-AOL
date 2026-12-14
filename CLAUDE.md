# echo — project guide for Claude Code

echo is a zero-shot AI voice cloner. The user records 30 s – 1 min of their voice, types English text, and hears it back in their own voice.
Final project for BINUS **Deep Learning (COMP6826001)** and **Speech Recognition (COMP6822001)**. Deadline: ~24 Dec 2026. Team of 5.

Read these before writing code:
- `docs/PRODUCT.md` — case study, users, flows, scope
- `docs/ARCHITECTURE.md` — system design, API contract, folder layout
- `docs/MODEL_INTEGRATION.md` — how to connect the trained model
- `docs/SR_SLIDES.md`, `docs/USER_TESTING.md` — Speech Recognition course: slide content, results, user test
- `docs/DESIGN.md` — design system rules (tokens, type, components, layout)

## Golden rules
1. **English only.** UI copy and model input are English.
2. **Never fake results.** Every number shown in the UI or report (SECS, MCD, RTF, timings, ratings) must come from a real run. Use `[fill]` / "—" placeholders until real data exists. The course rubric treats fabricated results as a serious violation.
3. **Use the design tokens and components.** No hardcoded hex colors, pixel sizes, or font names in components. Import from `web/src/tokens/`.
4. **Generation is a job, not a blocking request.** `POST /generate` returns a `job_id`; the frontend polls `GET /jobs/:id`.
5. **One GPU, one job at a time** (RTX 4060, 8 GB VRAM). Keep the queue in-process (asyncio). No Redis/Celery.
6. **Privacy:** delete the uploaded voice sample after the job finishes. Store only metrics and ratings.
7. Every AI-assisted change should be noted in `docs/AI_USAGE_LOG.md` (course requirement, 10% of the grade).

## Stack
- Frontend: React + Vite + TypeScript + Tailwind (`web/`)
- Backend: FastAPI + PyTorch (`api/`)
- Storage: local `tmp/` for audio, SQLite + CSV log for jobs/metrics
- Voice models: `models/` (code and weights; `models/registry.py` lists what the app offers)

## Figma
Source of truth for UI: Figma file `Voice Cloner - Design Test`
https://www.figma.com/design/Q9cGCLATySnMEDBN914xSU
- Section "1. Design system" — tokens doc, components (Button, Chip, Card, Play button, Record button, Nav, Logo)
- Section "2. States" — record button states, error states
- Section "3. Pages" — Home, Loading, Result, About the model (called "What is echo?" in the app)
When implementing a screen, read the specific frame via the Figma MCP (`get_design_context`) and map it to existing tokens/components. Waveforms and loading animations are static in Figma; build them in code (canvas / Web Audio) using `wave/*` tokens.

## Commands
- Frontend: `cd web && npm install && npm run dev`
- Backend: `conda activate echo-env && cd api && pip install -r requirements.txt && python -m uvicorn main:app --reload` (conda env `echo-env`, Python 3.12; never create a `.venv`)
- Speech recognition experiments: `python eval/asr_eval.py` (needs `eval/requirements.txt`)
- Lint/format: `ruff check .` · `npm run lint` (web)

## Working style
- Build bottom-up: tokens → components → pages → API wiring.
- Keep changes small and testable; run the app after each step.
- Ask before changing the API contract in `docs/ARCHITECTURE.md`; update the doc when it changes.
