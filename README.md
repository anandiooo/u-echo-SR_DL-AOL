# echo

Record your voice once, type a sentence, and hear it back in your own voice.

echo is a zero-shot AI voice cloner: it needs 30 seconds to 1 minute of someone's speech and no training on that person.
It is the final project for BINUS **Deep Learning** (COMP6826001) and **Speech Recognition** (COMP6822001).

**Why:** audio can't be edited like text. A lecturer who changes one number on a slide has to record the whole segment again. With echo, they only retype the sentence. See the [product brief](docs/PRODUCT.md).

> **Status:** echo runs a temporary voice model until the final one is ready. The default is Qwen3-TTS 0.6B Base, a ready-made voice cloner we did not train. Our own model is in the list too, but it does not copy voices well yet. See [model integration](docs/MODEL_INTEGRATION.md).

## Features

- Record in the browser, or upload a WAV, MP3 or M4A file (up to 10 MB)
- Checks the recording's length and background noise before using it
- Choose between two models: Qwen3-TTS and our own
- Shows real progress for each stage, with a cancel button
- Play, download and rate the result (the WAV file says which model made it), compare models, or add noise to test robustness
- Logs each run's metrics and rating to a CSV file for analysis

## Getting started

You need [Miniconda](https://docs.conda.io/) or Anaconda, [Node.js](https://nodejs.org/) 22.12 or newer, and Git. FFmpeg is not needed. The commands below are for Windows PowerShell.

```powershell
git clone https://github.com/anandiooo/u-echo-SR_DL-AOL.git
cd u-echo-SR_DL-AOL
```

**Install (once)**

```powershell
conda create -n echo-env python=3.12
conda activate echo-env
pip install -r api\requirements.txt
cd web
npm install
cd ..
```

The first generation downloads the ready-made models (about 3 GB), so it needs internet and takes longer. The default model needs an NVIDIA GPU. A "SoX could not be found" message in the API terminal is harmless.

Already installed echo before? Run `pip install -r api\requirements.txt` again in `echo-env`, because the default model needs new packages. To try our own model too, ask the team for `final.pt` and put it in `models/ours/`. It is not in git.

**Run (two terminals, both starting in the project folder)**

```powershell
# Terminal 1: API
conda activate echo-env
cd api
python -m uvicorn main:app --reload
```

```powershell
# Terminal 2: web app
cd web
npm run dev
```

Open http://localhost:5173 and allow the microphone. The API has interactive docs at http://localhost:8000/docs.

## How it works

```
Browser (React)  ──▶  FastAPI  ──▶  job queue  ──▶  voice model
```

1. **Listening:** load and resample the recording
2. **Fingerprint:** a speaker encoder turns the voice into an embedding
3. **Writing:** a generator turns the text and embedding into a mel-spectrogram
4. **Sound:** a vocoder turns the mel-spectrogram into audio, which is then scored

Generation runs as a background job, one at a time, because the target GPU has 8 GB of memory. The web app checks the job's status about once a second.

**Built with:** React, TypeScript, Vite and Tailwind CSS (web); FastAPI, NumPy, PyAV and SQLite (API). The voice model uses PyTorch.

## Project structure

```
api/      FastAPI server, job queue and audio pipeline
models/   Voice models: code, weights and the list the app offers
web/      React app: pages, components and design tokens
docs/     Product brief, architecture, design system and guides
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
| [Brief checklist](docs/BRIEF_CHECKLIST.md) | What the course brief asks for, and what is left |

## Development

```powershell
cd web
npm run lint     # ESLint and Prettier
npm run build    # type check and production build
```

```powershell
conda activate echo-env
python -m ruff check .
```

Commit messages start with a type: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:` or `test:`.

## Team

Five BINUS University students: [fill]
