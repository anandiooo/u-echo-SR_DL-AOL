# echo — product brief

## One line
Record your voice once; after that, type the narration and hear it in your own voice.

## Case study (primary user)
**Bu Rina, 38, lecturer.** Makes and updates ~20 lecture videos per semester, no time for audio editing.
> "It's tiring to voice every explanation in my videos myself."

**Problem:** manual voice-over eats up lecturers' time. Every new or changed topic means recording, starting over after a mistake, editing, then uploading. Yet students are more comfortable hearing their own lecturer's voice.

**What Bu Rina needs:** just type the narration, and have it read out in her own voice.

**Why deep learning:** capturing a voice from under a minute of speech needs a learned speaker embedding; natural new speech needs a generative model; similarity is measured with embeddings.

## User flow (web)
Home is one page. Its "studio card" holds a vertical 3-step stepper: ① Your voice → ② Your words → ③ Listen. One step is open at a time, and finished steps collapse to a one-line summary. There are no separate Loading or Result pages.

1. **Hero:** explains echo, with three facts: 20–30 s sample, English only, sample deleted after use.
2. **① Your voice:** read the passage out loud and record it, or upload a file. 20 to 90 seconds; reading the passage takes about 30. The backend checks duration and noise → "Sounds clear" or an error. Afterwards: play it back or "Re-record".
3. **② Your words:** type English text (max 500 characters) or start from a sample sentence, choose a model, "Make it speak". Opens when ① is done.
4. **③ Listen, generating:** the waveform grows as audio is generated, with the four real pipeline stages and their timings. Cancel.
5. **③ Listen, result:** switch between Original and AI voice, play, "NN% sounds like you" (real SECS), Download WAV or MP3, Try another sentence, "For the nerds" (SECS, MCD, RTF, checkpoint, Add noise, Compare models), rating (Not really / Kinda / Spot on). "Edit" reopens ②.
6. **Good to know:** why 20 to 30 seconds, voice safety, how it works.
7. **What is echo?** (separate page): a short explanation for anyone: the case study (Bu Rina), how it makes your voice, our four models, how well they work, diagrams and details to open, and privacy. It does not follow the course brief; the report does. Values come from `web/src/data/models.ts`.

## Reading along (Speech Recognition)
Part of ① Your voice, only for recordings. **Why:** people stop early, skip lines or say something else, and only notice after waiting for a result.
1. While recording, words of the passage change colour once echo hears them. One line shows the newest words and the delay.
2. After recording, echo checks if it was the passage. If not: "That didn't sound like the passage", with **Record again** and **Use it anyway**. It never blocks, because a voice can be copied from any clear speech.
3. If speech recognition is not available (GPU busy, models still loading), recording works as before, without the check.

Everything runs on our own computer, with no outside speech recognition service. English only.

## Error states (must exist)
Too much background noise · Sample too short (<20 s) · Unsupported file (WAV/MP3/M4A, ≤20 MB) · Empty text · Text too long (>500 chars) · Model busy (queue full).
Limits above are proposals — confirm with the team.

## Scope (MVP for deadline)
In: record/upload, quality check, generate with model choice, generating state with real stages, result with metrics, download, rating, error states, About page with real data.
Also in, for Speech Recognition: following along while the user reads the passage.
Out (future): speech-recognition practice mode, PPTX import, per-sentence regeneration, LMS integration, mobile layouts (breakpoints documented only).

## Rubric map (Deep Learning)
Data & experiments 20% · Model 20% · Analysis 20% · Real-world fit 15% · App 15% · AI usage 10%.
The app supports the rubric by: model picker (compare experiments live), real metrics (SECS, RTF, VRAM), CSV logging (robustness + MOS data). The rest goes in the report.
