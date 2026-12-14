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
- **Model registry:** Qwen3-TTS 0.6B (ready-made, default for now) and 1.7B (ready-made), kNN-VC (ready-made), and our echo-v0, echo-v1, echo-v2 and echo-v3. Only models that work are listed. They load on first use, one in memory at a time; call `torch.cuda.empty_cache()` when switching.
- **Audio conversion:** browser sends WebM/Opus; backend converts to mono WAV at the model sample rate (PyAV, which bundles FFmpeg).
- **Sample length:** 20 to 30 seconds, up to 20 MB. Recording stops by itself at 30 s, also when the passage is not finished; the reading check allows that. If the limit is ever raised: models read samples over 60 s in parts and average the voiceprints (`pieces` in `models/common.py`), which needs less GPU memory. Shorter → `too_short`: "We need at least 20 seconds of you talking. Yours was 12 seconds." (with the real length). Longer → `too_long`.
- **Privacy:** sample stored in `tmp/` until its job ends (or 30 min if never used), then deleted. The voice embedding (for Qwen3-TTS, also up to 15 s of the recording as sound codes and its words) stays in memory and the generated audio in `tmp/` for 30 min. Persist only metrics and ratings. The browser keeps its own copy of the recording for the open tab and re-enrolls if the server needs it again (for example to compare models).
- **CORS** enabled for the Vite dev server. WebSockets ignore CORS, so `api/live.py` checks the origin itself.
- **Works without internet:** the models run on this computer and the fonts are part of the web app. `api/prepare_offline.py` downloads the rest, proves that every model runs with the internet cut off, and writes `models/pretrained/offline-ready`. If that file exists, `api/config.py` turns on Hugging Face's offline mode, so loading a model no longer waits for a server it cannot reach.
- **Following the reading** shares the GPU with the jobs through one lock: while someone records, jobs wait. The other way round the socket says `busy`, and the recording goes on without the reading check.

## API contract
| Method & path | Request | Response |
|---|---|---|
| `POST /enroll` | multipart audio file | `{voice_id, duration_s, quality: {ok, reason?}}` |
| `POST /generate` | `{voice_id, text, model, add_noise?: 0\|10\|20}` | `{job_id}` |
| `GET /jobs/{id}` | — | `{status: queued\|running\|done\|error\|cancelled, model, add_noise, is_stub, stage, stages: [{name, seconds}], progress: 0–1, audio_url?, metrics?: {secs, mcd, rtf, seconds_total}, error?}` |
| `DELETE /jobs/{id}` | — | `{ok: true}` (cancels a queued or running job) |
| `GET /audio/{id}` | `?download=true` to save as a file, `&format=mp3` for MP3 (default `wav`) | `audio/wav` or `audio/mpeg` (128 kbps, converted on request), named like `echo-ai-voice_qwen3tts_2026-12-12_221530.wav` (with `_noise10db` before the date if noise was added). The file holds its model, sample length, noise, scores and date as RIFF INFO tags (ID3 tags in MP3), but never the typed text |
| `POST /jobs/{id}/rating` | `{rating: 1\|2\|3}` | `{ok: true}` |
| `WS /transcribe` | see [Following the reading](#following-the-reading) | live updates while the user records |
| `GET /models` | — | `[{id, label, checkpoint, is_default}]` |
| `GET /health` | — | `{device, vram_used_gb, models_loaded, queue_length}` |

Error responses: `{error: {code, message, action}}` with codes `too_noisy`, `too_short`, `bad_file`, `empty_text`, `text_too_long`, `busy`, `too_long`, `voice_expired`, `job_not_found`, `generation_failed`, `transcription_failed`, `bad_request`. A rejected sample is an error response, so a 200 from `/enroll` always has `quality.ok: true`. Where a design exists, `message`/`action` match the copy in Figma "2. States".

## Pipeline stages (names shown in UI)
1. `listening` — load + resample sample
2. `fingerprint` — speaker encoder → embedding
3. `writing` — generator → mel-spectrogram
4. `sound` — vocoder → wav, then metrics (SECS via cosine similarity of voiceprints from a separate speaker model, RTF, MCD)

**MCD** (in dB, lower is better) needs a real recording of the same words, which does not exist for the typed sentence. So `api/mcd.py` cuts off the last 7–10 s of the sample, clones the rest, lets the model read the words of the cut-off part (written down by Whisper), and compares the two after lining them up in time (DTW). It is measured once per voice, model and noise level, so every sentence of that voice shows the same value. `null` if it could not be measured. This extra work is not part of `rtf` and `seconds_total`.

## Following the reading
![How echo follows the reading](diagrams/follow-along.svg)

Step 1 sends the microphone to `WS /transcribe` while it records. The API only returns words. The browser compares them with the passage (`web/src/lib/reading.ts`):

- It lines up both texts (longest common subsequence), so skipped, extra and misheard words are fine. A match counts only next to another match, because words like "the" occur in any text.
- **Reading** means: at least 60% of the passage was read, or at least 60% of what was said is in the passage (for people who stop early).
- Tried on 2026-12-14 with the app's own recogniser: the passage in four synthetic Kokoro voices (in full, the first 20 s, and with white noise at 10 dB SNR) scored 0.99–1.00, and 20 LibriSpeech recordings of other texts (39–45 s) scored 0.00–0.05. Not tried yet with real people reading the passage.
- The check never blocks: the user can use the recording anyway. Uploaded files are not checked. If listening fails, there is no check.

### How the speech recognition works
Whisper small.en, running on our own GPU (`models/asr.py`). Whisper is made for finished recordings, so we run it again and again on the sentence being spoken:

1. The browser sends 16-bit mono sound in pieces of 0.1 s. The server resamples it to 16 kHz.
2. Silero VAD finds speech. A sentence ends after 0.6 s of silence, or at 15 s, where we cut at a quiet moment.
3. After every 0.5 s of new sound, Whisper transcribes the sentence so far.
4. Words that two passes in a row agree on are **stable**. The next pass continues after them, so long sentences do not get slower.
5. When the sentence ends, Whisper transcribes all of it once more, without help from step 4. That text is **final**.

Messages on `WS /transcribe`:

| From | Message | Meaning |
|---|---|---|
| Browser | `{"sample_rate": 48000}` | First message |
| Server | `{"type": "ready"}` | Models are loaded, start sending |
| Browser | binary, 16-bit little-endian mono | Sound, also during silence |
| Server | `{"type": "partial" \| "final", stable, tentative, latency_s}` | The current sentence. `final` ends it |
| Browser | `"stop"` (any text) | No more sound |
| Server | `{"type": "done", model, audio_s, words, updates, latency_median_s, latency_p95_s, rtf}` | All sentences are final |
| Server | `{"type": "error", error: {code, message, action}}` | Same errors as the other routes |

`latency_s` is the age of the oldest sound that is in a transcript for the first time: the longest any sound in this update waited, measured from its arrival at the server. `rtf` is Whisper's working time divided by the length of the sound.

Privacy: sound and words stay in memory and are never saved. `api/data/transcripts.csv` gets one row per recording with only the numbers of `done`.

Experiments: `eval/asr_eval.py` (accuracy and speed per condition) and `eval/check_server.py` (real time, through the API). Results are in `eval/results/`.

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
  live.py            speech recognition while recording, over a WebSocket
  prepare_offline.py  run once while online, so echo works without internet
  storage.py         tmp audio, SQLite, CSV log
models/              voice models: code and weights (weights are not in git)
  registry.py        list of models the app offers
  base.py            what every model must provide
  asr.py             live speech recognition: Silero VAD and Whisper
  common.py          ready-made TTS, Whisper and similarity check, shared by the models
  qwen3tts/          default for now (ready-made Qwen3-TTS 0.6B Base), and 1.7B
  knnvc/             ready-made kNN-VC
  echo/              code for all our models (must match the training code)
  echo-v0/ … echo-v3/  weights of our models: final.pt, and speaker_encoder.pt for v0 and v1
  pretrained/        ready-made models, downloaded on first use
  archive/           not used by the app, not in git: training output, training code, zips
eval/                speech recognition experiments and their results
docs/
```

## Logging (for the report)
One CSV row per finished job in `api/data/jobs.csv`, exported from SQLite so late ratings are included. Rows named `placeholder:*` come from the stand-in model: exclude them from the report. SECS comes from the judge in `models/common.py`. It changed from ECAPA to ResNet on 2026-12-12, so leave out rows from that day and before. Columns: `timestamp, model, sample_duration_s, noise_db, secs, mcd, rtf, seconds_total, rating`. `mcd` is empty for jobs before it was added on 2026-12-13, and repeats for jobs with the same voice, model and noise: count it once. Do not compare it with `val_mcd` from training, which was measured another way. Used for robustness tables and MOS.
