# echo — architecture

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
- **Model registry:** Qwen3-TTS (ready-made, default for now) and our model. Only models that work are listed. They load on first use, one in memory at a time; call `torch.cuda.empty_cache()` when switching.
- **Audio conversion:** browser sends WebM/Opus; backend converts to mono WAV at the model sample rate (PyAV, which bundles FFmpeg).
- **Sample length:** 30 seconds to 1 minute. Shorter → `too_short`: "We need at least 30 seconds of you talking. Yours was 12 seconds." (with the real length). Longer → `too_long`.
- **Privacy:** sample stored in `tmp/` until its job ends (or 30 min if never used), then deleted. The voice embedding (for Qwen3-TTS, also up to 15 s of the recording as sound codes and its words) stays in memory and the generated audio in `tmp/` for 30 min. Persist only metrics and ratings. The browser keeps its own copy of the recording for the open tab and re-enrolls if the server needs it again (for example to compare models).
- **CORS** enabled for the Vite dev server.

## API contract
| Method & path | Request | Response |
|---|---|---|
| `POST /enroll` | multipart audio file | `{voice_id, duration_s, quality: {ok, reason?}}` |
| `POST /generate` | `{voice_id, text, model, add_noise?: 0\|10\|20}` | `{job_id}` |
| `GET /jobs/{id}` | — | `{status: queued\|running\|done\|error\|cancelled, model, add_noise, is_stub, stage, stages: [{name, seconds}], progress: 0–1, audio_url?, metrics?: {secs, rtf, seconds_total}, error?}` |
| `DELETE /jobs/{id}` | — | `{ok: true}` (cancels a queued or running job) |
| `GET /audio/{id}` | `?download=true` to save as a file | `audio/wav`, named like `echo-ai-voice_qwen3tts_2026-12-12_221530.wav` (with `_noise10db` before the date if noise was added). The file holds its model, sample length, noise, scores and date as RIFF INFO tags, but never the typed text |
| `POST /jobs/{id}/rating` | `{rating: 1\|2\|3}` | `{ok: true}` |
| `GET /models` | — | `[{id, label, checkpoint, is_default}]` |
| `GET /health` | — | `{device, vram_used_gb, models_loaded, queue_length}` |

Error responses: `{error: {code, message, action}}` with codes `too_noisy`, `too_short`, `bad_file`, `empty_text`, `text_too_long`, `busy`, `too_long`, `voice_expired`, `job_not_found`, `generation_failed`, `bad_request`. A rejected sample is an error response, so a 200 from `/enroll` always has `quality.ok: true`. Where a design exists, `message`/`action` match the copy in Figma "2. States".

## Pipeline stages (names shown in UI)
1. `listening` — load + resample sample
2. `fingerprint` — speaker encoder → embedding
3. `writing` — generator → mel-spectrogram
4. `sound` — vocoder → wav, then metrics (SECS via cosine similarity of voiceprints from a separate speaker model, RTF)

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
  storage.py         tmp audio, SQLite, CSV log
models/              voice models: code and weights (weights are not in git)
  registry.py        list of models the app offers
  base.py            what every model must provide
  placeholder.py     hum, for testing the app without a model
  common.py          ready-made TTS and similarity check, shared by the models
  qwen3tts/          default for now (ready-made Qwen3-TTS 0.6B Base)
  knnvc/             ready-made kNN-VC, only for comparisons, not in the app
  ours/              our model and final.pt
  pretrained/        ready-made models, downloaded on first use
  archive/           original training output (vc_fix_run)
docs/
```

## Logging (for the report)
One CSV row per finished job in `api/data/jobs.csv`, exported from SQLite so late ratings are included. Rows named `placeholder:*` come from the stand-in model: exclude them from the report. SECS comes from the judge in `models/common.py`. It changed from ECAPA to ResNet on 2026-12-12, so leave out rows from that day and before. Columns: `timestamp, model, sample_duration_s, noise_db, secs, rtf, seconds_total, rating`. Used for robustness tables and MOS.
