# echo

Record your voice once, type a sentence, and hear it back in your own voice.

echo is a zero-shot AI voice cloner: it needs 10–30 seconds of someone's speech and no training on that person.
It is the final project for BINUS **Deep Learning** (COMP6826001) and **Speech Recognition** (COMP6822001).

**Why:** audio can't be edited like text. A lecturer who changes one number on a slide has to record the whole segment again. With echo, they only retype the sentence. See the [product brief](docs/PRODUCT.md).

> **Status:** the web app and API work, but the trained model is not connected yet. Until it is, echo plays a hum at roughly the speaker's pitch instead of speech, and shows no scores.

## Features

- Record in the browser, or upload a WAV, MP3 or M4A file (up to 10 MB)
- Checks the recording's length and background noise before using it
- Choose between models: Baseline, Exp 1, Exp 2 and XTTS (reference)
- Shows real progress for each stage, with a cancel button
- Play, download and rate the result, compare models, or add noise to test robustness
- Logs each run's metrics and rating to a CSV file for analysis

## Getting started

You need [Python](https://www.python.org/) 3.13, [Node.js](https://nodejs.org/) 22.12 or newer, and Git. FFmpeg is not needed. The commands below are for Windows PowerShell.

```powershell
git clone https://github.com/anandiooo/u-echo-SR_DL-AOL.git
cd u-echo-SR_DL-AOL
```

**Install (once)**

```powershell
cd api
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd ..\web
npm install
cd ..
```

**Run (two terminals, both starting in the project folder)**

```powershell
# Terminal 1: API
cd api
.venv\Scripts\python -m uvicorn main:app --reload
```

```powershell
# Terminal 2: web app
cd web
npm run dev
```

Open http://localhost:5173 and allow the microphone. The API has interactive docs at http://localhost:8000/docs.

On macOS or Linux, use `.venv/bin/python` instead of `.venv\Scripts\python`.

## How it works

```
Browser (React)  ──▶  FastAPI  ──▶  job queue  ──▶  voice model
```

1. **Listening:** load and resample the recording
2. **Fingerprint:** a speaker encoder turns the voice into an embedding
3. **Writing:** a generator turns the text and embedding into a mel-spectrogram
4. **Sound:** a vocoder turns the mel-spectrogram into audio, which is then scored

Generation runs as a background job, one at a time, because the target GPU has 8 GB of memory. The web app checks the job's status about once a second.

**Built with:** React, TypeScript, Vite and Tailwind CSS (web); FastAPI, NumPy, PyAV and SQLite (API). The trained model will use PyTorch.

## Project structure

```
api/    FastAPI server, job queue, audio pipeline and model registry
web/    React app: pages, components and design tokens
docs/   Product brief, architecture, design system and guides
```

## Results

Scores will be added here once the trained models have been evaluated. We only report numbers from real runs.

## Privacy and responsible use

- Only clone a voice with that person's permission.
- The server deletes the uploaded recording when its job ends, or after about 30 minutes if it is never used.
- The voice embedding and generated audio are kept for about 30 minutes. Only metrics and ratings are stored long term.
- Results are labelled as AI-generated audio in the app.

## Documentation

| Document | What's inside |
|---|---|
| [Product brief](docs/PRODUCT.md) | Case study, user flow and scope |
| [Architecture](docs/ARCHITECTURE.md) | System design and API contract |
| [Model integration](docs/MODEL_INTEGRATION.md) | How to connect the trained model |
| [Design system](docs/DESIGN.md) | Colours, type, components and layout |
| [AI usage log](docs/AI_USAGE_LOG.md) | Where AI tools helped |

## Development

```powershell
cd web
npm run lint     # ESLint and Prettier
npm run build    # type check and production build
```

```powershell
cd api
.venv\Scripts\python -m ruff check .
```

Commit messages start with a type: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:` or `test:`.

## Team

Five BINUS University students: [fill]
