# echo — product brief

## One line
Record your voice once; after that, fixing narration is as easy as editing text.

## Case study (primary user)
**Bu Rina, 38, lecturer.** Updates ~20 lecture videos per semester, no time for audio editing.
> "I only changed one number on a slide, but I had to re-record 10 minutes."

**Problem:** audio can't be edited like text. Small slide changes force re-recording whole segments, so videos stay outdated and sound inconsistent.

**Why deep learning:** capturing a voice from ~10 s needs a learned speaker embedding; natural new speech needs a generative model; similarity is measured with embeddings.

## User flow (web)
1. **Home** — hero explains echo; "Record my voice".
2. **Step 1 — Lend us your voice:** record in browser or upload (10–30 s). User reads a verification sentence. Backend checks duration and noise → "Sounds clear" or an error.
3. **Step 2 — Tell it what to say:** type English text, choose model (default: best experiment), "Make it speak". Locked until Step 1 passes.
4. **Loading:** waveform grows as audio is generated; checklist of real pipeline stages with timings; Cancel.
5. **Result:** play AI voice (original sample faded behind), "87% sounds like you" (real SECS), Download, Try another sentence, "For the nerds" panel (RTF, SECS, MCD, checkpoint, Add noise, Compare models), rating (Not really / Kinda / Spot on).
6. **About the model:** problem, data, model, experiments, analysis, real-world fit, responsible AI, team. Values come from experiment JSON, not hardcoded.

## Error states (must exist)
Too much background noise · Sample too short (<10 s) · Unsupported file (WAV/MP3/M4A, ≤10 MB) · Empty text · Text too long (>500 chars) · Model busy (queue full).
Limits above are proposals — confirm with the team.

## Scope (MVP for deadline)
In: record/upload, quality check, generate with model choice, loading with real stages, result with metrics, download, rating, error states, About page with real data.
Out (future): speech-recognition practice mode, PPTX import, per-sentence regeneration, LMS integration, mobile layouts (breakpoints documented only).

## Rubric map (Deep Learning)
Data & experiments 20% · Model 20% · Analysis 20% · Real-world fit 15% · App 15% · AI usage 10%.
The app supports the rubric by: model picker (compare experiments live), real metrics (SECS, RTF, VRAM), CSV logging (robustness + MOS data), About page.
