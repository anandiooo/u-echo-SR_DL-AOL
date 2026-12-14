# echo

Record your voice once, type a sentence, and hear it back in your own voice.

echo is a zero-shot AI voice cloner: it needs 20 to 30 seconds of someone's speech and no training on that person.
It is the final project for BINUS **Deep Learning** (COMP6826001) and **Speech Recognition** (COMP6822001).

**Why:** manual voice-over eats up lecturers' time: every new or changed topic means recording, redoing mistakes, editing and uploading. With echo, they just type the narration and hear it in their own voice. See the [product brief](docs/PRODUCT.md).

> **Status:** echo runs a temporary voice model until the final one is ready. The default is Qwen3-TTS 0.6B Base, a ready-made voice cloner we did not train. Our own models are in the list too, but they do not copy voices well yet. See [model integration](docs/MODEL_INTEGRATION.md).

## Features

- **Follows your reading:** while you record, live speech recognition on your own computer lights up the words you have read, and asks you if it was another text
- Record in the browser, or upload a WAV, MP3 or M4A file (20 to 90 seconds, up to 20 MB)
- Checks the recording's length and background noise before using it
- Choose between seven models: Qwen3-TTS (0.6B and 1.7B) and kNN-VC (ready-made), and our own echo-v0, echo-v1, echo-v2 and echo-v3
- Shows real progress for each stage, with a cancel button
- Play, download and rate the result (as WAV or MP3; the file says which model made it), compare models, or add noise to test robustness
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

The first recording downloads Whisper small.en (about 1 GB). The first generation downloads the ready-made models (about 3 GB, and 4.5 GB more for Qwen3-TTS 1.7B), so it needs internet and takes longer. The default model needs an NVIDIA GPU. A "SoX could not be found" message in the API terminal is harmless.

Already installed echo before? Run `pip install -r api\requirements.txt` again in `echo-env`, because the default model needs new packages. To try our own models too, ask the team for the weights and put them in `models/echo-v0/` to `models/echo-v3/`: one `final.pt` in each, plus `speaker_encoder.pt` for v0 and v1. They are not in git.

**Use it without internet (once, while online)**

```powershell
conda activate echo-env
python api\prepare_offline.py
```

This downloads everything, then runs the speech recognition and every model again with the internet cut off. When it says "Ready", restart the API: from then on options A and B below work with no connection at all. Our own models are skipped if their weights are missing. Run it again after adding a model. To let the API use the internet again, delete `models/pretrained/offline-ready`.

Two things still need internet: sharing echo online (option C) and the GitHub link on the "What is echo?" page.

**Run the website**

Pick one option. The first use downloads the model weights (about 3 GB), unless you ran the offline step above.

**Option A — full local (development, hot reload)**

Two terminals, both starting in the project folder.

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

Open http://localhost:5173 and allow the microphone. The API has interactive docs at http://localhost:8000/docs. Edits to `web/` reload the page; edits to `api/` restart the server. Use this while building the app.

**On your phone (same Wi-Fi).** Browsers block the microphone on plain `http://` addresses other than localhost. Keep the API running and use the HTTPS dev server instead:

```powershell
cd web
npm run dev:lan
```

Open the `https://<laptop-ip>:5174` "Network" address it prints and accept the certificate warning once (the certificate is self-signed). API calls go through the same address. Anyone on the network can use the app while it runs, without a login. If the page does not load, allow Node.js through Windows Firewall, or use Option C.

**Option B — nginx (one URL, production build)**

Use this for demos and the report: one port, no CORS, the same thing a real server would serve. It runs the built files, so after changing `web/` you must build again.

Once: install nginx for Windows. Download the stable zip from <https://nginx.org/en/download.html>, extract it, and rename the folder to `C:\nginx` so `C:\nginx\nginx.exe` exists. There is no installer and no admin service. If you put it elsewhere, pass `-NginxHome <path>` to the script. Then:

**1. Build the frontend** (repeat after any change in `web/`). `web/.env.production` points the app at `/api`.

```powershell
cd web
npm run build
cd ..
```

**2. Terminal 1 — API**, bound to localhost:

```powershell
conda activate echo-env
cd api
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**3. Terminal 2 — set the login, then start nginx**, from the project folder:

```powershell
.\deploy\set-password.ps1
.\deploy\start-nginx.ps1
```

Open http://localhost:8080 and sign in as `echo` with the password you just set. nginx serves the app and forwards `/api/*` to FastAPI, so there is one origin and no CORS setup.

| Command | What it does |
|---|---|
| `.\deploy\start-nginx.ps1` | Start, or reload if already running |
| `.\deploy\start-nginx.ps1 status` | Check the process and port 8080 |
| `.\deploy\start-nginx.ps1 reload` | Reload after editing `deploy/nginx.conf` |
| `.\deploy\start-nginx.ps1 stop` | Graceful stop |

**Option C — share it online (this laptop stays the host)**

Start the API and nginx (Option B), then open a Cloudflare quick tunnel:

```powershell
# Terminal 3, from the project folder
.\deploy\start-tunnel.ps1
```

It prints a public HTTPS address such as `https://waves-ratios-reactions-done.trycloudflare.com`. Share that link; `Ctrl+C` closes it. No router changes, no public IP, no firewall rule: the tunnel dials out, so it also works behind CGNAT. HTTPS is included, which the microphone requires.

- The URL changes every time you start the tunnel.
- The laptop must stay on, awake and online. On AC power: `powercfg /change standby-timeout-ac 0`.
- Anyone with the link can upload audio and queue jobs on your GPU. Share it with the team or lecturer only, and stop the tunnel when the demo ends.
- Free quick tunnels have no uptime guarantee. For a fixed address you need a domain (named Cloudflare Tunnel or ngrok reserved domain). Without one, start the tunnel before the demo and leave it running: the URL only changes when you restart it.

**Login.** nginx asks for a username and password before serving anything, on localhost and on the public URL alike. The user is `echo`; set or change the password with:

```powershell
.\deploy\set-password.ps1
```

It prompts for the new password and reloads nginx. Credentials live in `deploy/.htpasswd`, which is gitignored. The dev server (`npm run dev`, :5173) is not affected.

**Stable URL.** If you own a domain in a Cloudflare account, replace the quick tunnel with a named one:

```powershell
.\deploy\named-tunnel.ps1 -Hostname echo.example.com
```

The first run opens a Cloudflare login, creates the tunnel and the DNS record; later runs reuse them and keep the same URL. Keep the tunnel window open.

All options need the API process running (and, for B and C, nginx). If the page loads but actions fail with "We can't reach echo", the API terminal is down. Build output, config and troubleshooting are in [deploy/README.md](deploy/README.md). If PowerShell blocks a script, run `powershell -ExecutionPolicy Bypass -File .\deploy\start-nginx.ps1`.

## How it works

```
Browser (React)  ──▶  FastAPI  ──▶  job queue  ──▶  voice model
```

1. **Listening:** load and resample the recording
2. **Fingerprint:** a speaker encoder turns the voice into an embedding
3. **Writing:** a generator turns the text and embedding into a mel-spectrogram
4. **Sound:** a vocoder turns the mel-spectrogram into audio, which is then scored

While you record, the browser also streams the microphone over a WebSocket. Whisper small.en transcribes the sentence again every half second, and the web app compares the words with the passage. See [Architecture](docs/ARCHITECTURE.md#following-the-reading).

Generation runs as a background job, one at a time, because the target GPU has 8 GB of memory. The web app checks the job's status about once a second.

**Built with:** React, TypeScript, Vite and Tailwind CSS (web); FastAPI, NumPy, PyAV and SQLite (API). The voice model uses PyTorch.

## Project structure

```
api/      FastAPI server, job queue and audio pipeline
deploy/   nginx config and start script for the built app
models/   Voice models: code, weights and the list the app offers
web/      React app: pages, components and design tokens
eval/     Speech recognition experiments and their results
docs/     Product brief, architecture, design system and guides
```

## Results

The scores so far, and how they were measured, are in [Model integration](docs/MODEL_INTEGRATION.md). Our models were trained with the code in [voice-over-gan](https://github.com/reygish/voice-over-gan). We only report numbers from real runs.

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
| [Speech Recognition slides](docs/SR_SLIDES.md) | Content for the SR slides, with the measured results |
| [User testing kit](docs/USER_TESTING.md) | Tasks, questions and empty tables for the user test |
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
