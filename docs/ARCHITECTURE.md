# echo — architecture

![The whole system](diagrams/system.svg)

The same in short:

```
Browser (React)  ──HTTP/JSON──▶  FastAPI  ──queue──▶  GPU worker (PyTorch)
  record/upload                   validate             speaker encoder → generator → vocoder → metrics
  poll job status                 create jobs          models loaded once, chosen per request
  player + waveform               serve audio
                                      │                         │
                                      ▼                         ▼
                              SQLite + CSV log           tmp/ audio (deleted after job)
```

## Key decisions
- **Async jobs:** `POST /generate` returns `job_id` immediately; frontend polls `GET /jobs/:id` (~1 s). The response includes the active stage and per-stage timings — this drives the generating state in step ③.
- **Single GPU worker:** in-process `asyncio.Queue` + one background task. Queue limit → `503 busy` → "Our model is busy" UI.
- **Model registry:** Qwen3-TTS (ready-made, default for now), kNN-VC (ready-made), and our echo-v0, echo-v1, echo-v2 and echo-v3. Only models that work are listed. They load on first use, one in memory at a time; call `torch.cuda.empty_cache()` when switching.
- **Audio conversion:** browser sends WebM/Opus; backend converts to mono WAV at the model sample rate (PyAV, which bundles FFmpeg).
- **Sample length:** 30 seconds to 1 minute. Shorter → `too_short`: "We need at least 30 seconds of you talking. Yours was 12 seconds." (with the real length). Longer → `too_long`.
- **Privacy:** sample stored in `tmp/` until its job ends (or 30 min if never used), then deleted. The voice embedding (for Qwen3-TTS, also up to 15 s of the recording as sound codes and its words) stays in memory and the generated audio in `tmp/` for 30 min. Persist only metrics and ratings. The browser keeps its own copy of the recording for the open tab and re-enrolls if the server needs it again (for example to compare models).
- **CORS** enabled for the Vite dev server.

## API contract
| Method & path | Request | Response |
|---|---|---|
| `POST /enroll` | multipart audio file | `{voice_id, duration_s, quality: {ok, reason?}}` |
| `POST /generate` | `{voice_id, text, model, add_noise?: 0\|10\|20}` | `{job_id}` |
| `GET /jobs/{id}` | — | `{status: queued\|running\|done\|error\|cancelled, model, add_noise, is_stub, stage, stages: [{name, seconds}], progress: 0–1, audio_url?, metrics?: {secs, mcd, rtf, seconds_total}, error?}` |
| `DELETE /jobs/{id}` | — | `{ok: true}` (cancels a queued or running job) |
| `GET /audio/{id}` | `?download=true` to save as a file, `&format=mp3` for MP3 (default `wav`) | `audio/wav` or `audio/mpeg` (128 kbps, converted on request), named like `echo-ai-voice_qwen3tts_2026-12-12_221530.wav` (with `_noise10db` before the date if noise was added). The file holds its model, sample length, noise, scores and date as RIFF INFO tags (ID3 tags in MP3), but never the typed text |
| `POST /jobs/{id}/rating` | `{rating: 1\|2\|3}` | `{ok: true}` |
| `GET /models` | — | `[{id, label, checkpoint, is_default}]` |
| `GET /health` | — | `{device, vram_used_gb, models_loaded, queue_length}` |

Error responses: `{error: {code, message, action}}` with codes `too_noisy`, `too_short`, `bad_file`, `empty_text`, `text_too_long`, `busy`, `too_long`, `voice_expired`, `job_not_found`, `generation_failed`, `bad_request`. A rejected sample is an error response, so a 200 from `/enroll` always has `quality.ok: true`. Where a design exists, `message`/`action` match the copy in Figma "2. States".

## Pipeline stages (names shown in UI)
1. `listening` — load + resample sample
2. `fingerprint` — speaker encoder → embedding
3. `writing` — generator → mel-spectrogram
4. `sound` — vocoder → wav, then metrics (SECS via cosine similarity of voiceprints from a separate speaker model, RTF, MCD)

**MCD** (in dB, lower is better) needs a real recording of the same words, which does not exist for the typed sentence. So `api/mcd.py` cuts off the last 7–10 s of the sample, clones the rest, lets the model read the words of the cut-off part (written down by Whisper), and compares the two after lining them up in time (DTW). It is measured once per voice, model and noise level, so every sentence of that voice shows the same value. `null` if it could not be measured. This extra work is not part of `rtf` and `seconds_total`.

## Our models (echo-v0 to echo-v3)
All four share one generator design. echo-v0 and echo-v1 use HuBERT instead of XLS-R and our own voice encoder instead of ECAPA.

![The four versions compared](diagrams/versions.svg)

Yellow is the part we trained. Training code: https://github.com/reygish/voice-over-gan. Inputs and scores: `MODEL_INTEGRATION.md`.

echo-v0 and echo-v1:

![How echo-v0 and echo-v1 make a voice](diagrams/echo-pipeline-early.svg)

echo-v2 and echo-v3:

![How echo-v2 and echo-v3 make a voice](diagrams/echo-pipeline.svg)

Inside the generator (yellow = where the voice enters):

![Inside the generator](diagrams/echo-generator.svg)

How they were trained, outside this repo (yellow = our networks). echo-v0 and echo-v1:

![How echo-v0 and echo-v1 were trained](diagrams/training-early.svg)

echo-v2 and echo-v3:

![How echo-v2 and echo-v3 were trained](diagrams/training.svg)

The discriminator is only used in training. Data, losses and settings: `MODEL_INTEGRATION.md`.

## Folder layout
```
web/
  src/tokens/        tokens.css + tailwind theme (from Figma variables)
  src/components/    shared UI parts, listed in DESIGN.md
  src/pages/         Home, About, plus /components and /tokens previews
  src/studio/        the card on Home: voice, words, generating, result
  src/lib/api.ts     API client + job polling
api/
  main.py            FastAPI app + routes
  jobs.py            queue + worker
  pipeline.py        stages + metrics
  mcd.py             mel-cepstral distortion
  storage.py         tmp audio, SQLite, CSV log
models/              voice models: code and weights (weights are not in git)
  registry.py        list of models the app offers
  base.py            what every model must provide
  common.py          ready-made TTS, Whisper and similarity check, shared by the models
  qwen3tts/          default for now (ready-made Qwen3-TTS 0.6B Base)
  knnvc/             ready-made kNN-VC
  echo/              code for all our models (must match the training code)
  echo-v0/ … echo-v3/  weights of our models: final.pt, and speaker_encoder.pt for v0 and v1
  pretrained/        ready-made models, downloaded on first use
  archive/           not used by the app, not in git: training output, training code, zips
docs/
```

## Logging (for the report)
One CSV row per finished job in `api/data/jobs.csv`, exported from SQLite so late ratings are included. Rows named `placeholder:*` come from the stand-in model: exclude them from the report. SECS comes from the judge in `models/common.py`. It changed from ECAPA to ResNet on 2026-12-12, so leave out rows from that day and before. Columns: `timestamp, model, sample_duration_s, noise_db, secs, mcd, rtf, seconds_total, rating`. `mcd` is empty for jobs before it was added on 2026-12-13, and repeats for jobs with the same voice, model and noise: count it once. Do not compare it with `val_mcd` from training, which was measured another way. Used for robustness tables and MOS.
