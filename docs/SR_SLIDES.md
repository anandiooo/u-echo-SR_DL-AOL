# Speech Recognition: status and slide content

Written on 2026-12-14 against `Form Submit Final Project COMP6822001.docx`. All numbers come from `eval/results/librispeech/`. `[fill]` means we do not have it yet. **Never fill it with invented data.**

**Changed later on 2026-12-14:** the live transcript page is gone. The same speech recognition now follows the user while they read the passage in step 1. The measurements below are still valid, because the recogniser did not change. **The team still has to agree on the new research question**, and check that this smaller role is enough for the form, which asks for "real-time transcription displayed to the user": step 1 shows only the newest words and the delay.

## Status

| # | Item | Status | What is left for the team |
|---|---|---|---|
| 1 | ASR feature in the app | **Done** | Try it with a real microphone |
| 2 | WER/CER per condition (slide 12) | **Partly** | Baseline and two comparisons are done. **The form needs at least one harder condition, such as noise: not measured yet.** Command at the bottom |
| 3 | Latency, RTF, partial transcripts (slide 13) | **Done** | Optional: `check_server.py` for a longer real-time check |
| 4 | Transcript examples (slide 14) | **Done** for clean speech | Add examples from your own speakers |
| 5 | User testing, 5 or more people (slide 15) | **Not started** | Only you can do this: `USER_TESTING.md` |
| 6 | Architecture with ASR | **Done** | Put `diagrams/follow-along.svg` on a slide |
| 7 | Implementation | **Done** | |
| 8 | Discussion | **Half** | Add what users said |
| 9 | AI usage declaration | **Text ready** | Fill the `[fill]` cells in `AI_USAGE_LOG.md`: how *you* checked each output |
| 10 | Research question and conclusion | **Draft ready** | Finish the conclusion after the user test |
| 11 | Proof that the user is real | **Not started** | Interview questions are in `USER_TESTING.md` |

## 02 Problem (item 11)
Keep the slide, and add one line of proof: "We talked to [fill] lecturers. They make [fill] videos per semester and spend [fill] minutes on the voice of each one." Say clearly that Bu Rina is an example person based on them. Until the interviews are done, she is an assumption, and the form does not accept that.

## 03 Research question (item 10)
> **Can a speech recognition model that runs on one laptop follow a lecturer while they read a passage, accurately and quickly enough to tell whether they are reading it?** (draft)

1. How accurate is it, and what makes it worse? (WER, CER)
2. How fast do words appear? (delay, real-time factor)
3. Can it tell reading from other speech, and does that help lecturers make a good recording? (user test)

Link to the voice cloner: a good voice sample is the first step. The check catches people who stop early or say something else before they wait for a result.

## System architecture (item 6)
![Following the reading](diagrams/follow-along.svg)

Microphone → WebSocket → 16 kHz → Silero VAD → Whisper small.en every 0.5 s → compare two passes → line up with the passage → words light up while talking. Nothing goes to an outside service.

Be ready to explain:
- **Why not record first?** The form does not count that as real-time. We transcribe during speech.
- **Whisper is not a streaming model. How is it live?** We run it again on the sentence so far. Words that two passes in a row agree on are settled.
- **Why does it not get slower in long sentences?** Whisper continues after the settled words instead of writing them again. Before this change the delay grew from about 0.6 to 2.0 s within one 11-second clip (tried with base.en). After it, the delay stayed around 0.65 s.
- **Why a last pass?** It sees the whole sentence, so it can repair early mistakes and punctuation.

## Implementation (item 7)

| Part | What we use |
|---|---|
| Hardware | Laptop with NVIDIA RTX 4060 (8 GB), Windows 11 |
| Speech recognition | Whisper small.en with Hugging Face Transformers 5.15, PyTorch 2.11 (CUDA 12.8), half precision |
| Finding speech | Silero VAD 6.3 |
| Server | Python 3.12, FastAPI, WebSocket, PyAV for resampling |
| Web app | React 19, TypeScript, Vite, AudioWorklet for the microphone |
| Evaluation | jiwer 4.0 (WER, CER), wav2vec 2.0 for the time of each word |

## 12 Experiment results (item 2)
**Data:** LibriSpeech test-clean, 40 clips from 40 speakers, 7.1 minutes, 1,039 words. Clips were picked at random with a fixed seed. **Method:** every clip goes through the same code as the app, in pieces of 0.1 s. Before scoring, both texts get Whisper's normal rules: lower case, no punctuation, numbers as digits.

WER = (S + D + I) / N.

| Condition | S | D | I | WER | 95% interval | CER |
|---|---|---|---|---|---|---|
| **Baseline: clean, live, small.en** | 21 | 3 | 5 | **2.79%** | 1.45–4.39 | 0.96% |
| Whole clip at once, not live | 20 | 3 | 3 | 2.50% | 1.30–3.95 | 0.85% |
| Smaller model, base.en, live | 31 | 4 | 6 | 3.95% | 2.21–6.18 | 1.20% |
| People talking, 10 dB | | | | [fill] | | |
| People talking, 5 dB and 0 dB | | | | [fill] | | |
| 1.5 times faster speech | | | | [fill] | | |
| Phone quality, 8 kHz | | | | [fill] | | |
| Our own speakers, Indonesian accent, technical words | | | | [fill] | | |

**What it says**
- Live costs little accuracy here: 29 errors against 26 when Whisper hears the whole clip at once.
- small.en made fewer errors than base.en (29 against 41), but the intervals overlap, so 40 clips do not prove it is better.
- Speakers differ a lot: 27 of 40 had no errors, and the worst had 25%.

**Limits:** audiobook readers, mostly native English, short clips. Whisper may have seen LibriSpeech-like audio in training. Real lecturers will probably score worse, so the last row matters most.

## 13 Latency (item 3)

| | small.en (ours) | base.en |
|---|---|---|
| Update delay, median / p95 | **0.69 s / 0.89 s** | 0.61 s / 0.76 s |
| From the end of a word until it stays on screen, median / p95 | **0.37 s / 2.46 s** | 0.31 s / 2.00 s |
| Real-time factor (RTF) | **0.36** | 0.23 |
| Settled words that still changed in the next update | 0.6% | 0.7% |
| Pale words that changed in the next update | 15.3% | 16.2% |

- **Update delay** is how long the oldest sound in an update waited. About 0.5 s of it is waiting for enough new sound.
- **RTF 0.36** means 1 s of speech takes 0.36 s of work, so it keeps up.
- The 2.46 s are words that Whisper corrected later.
- The clock was simulated, with the real computing time of every pass. Network and screen time are not included. In one real-time test in Chrome, with a fake microphone playing a 13-second clip, the app itself showed a median of 0.77 s.

## 14 Transcript examples (item 4)
Real output, clean speech.

| Reference | Whisper wrote | Label | Pattern |
|---|---|---|---|
| saint **aignan** and **villeroy** took their leave | saint **enyan** and **vilaroi** took their leave | S, S | Names |
| the stool **phronsie** and all | the stool **fronzie** and all | S | Names |
| the **neo platonists** are only interesting | the **neoplatonists** are only interesting | S + D | Compound word, not a real mistake |
| my ale **i drink** this to your health | my ale **i would drink** this to your health | I | Added a likely word |
| my steel **would** sense **or changes right** | my steel sense **or change is right** | D, S, I | Old English |
| enjoy the **grand** feast … this **conquerin kingdoms** is hard work | enjoy the **great** feast … this **conquering kingdom** is hard work | S, S, S | Dialect, made standard |
| an **intrenchment** | an **entrenchment** | S | Old spelling, not a real mistake |
| adventure went down to the wall street office | adventure went down to the wall street office | Correct | |

**Pattern:** most mistakes are names, old spellings and unusual grammar. Whisper writes what is *likely*, which sounds right but can be wrong. For following the passage this matters little: it has no names, and a few wrong words do not change the result.

## 15 User testing (item 5)
[fill] Use the kit in `USER_TESTING.md`. Show all five rows of scores, then the problems.

## Discussion (item 8)

| | What we measured | What users said |
|---|---|---|
| **Strengths** | 2.79% WER on clean speech. Words follow in under a second. Runs locally, sound is never saved | [fill] |
| **Weaknesses** | Names and unusual words. Pale words change 15% of the time. Differences between speakers | [fill] |
| **Limits** | English only, one person at a time, one fixed passage, needs an NVIDIA GPU. The first start can take half a minute | [fill] |
| **Improvements** | Test Indonesian accents and adjust. Say which sentence was skipped | [fill] |

For each user problem, write: what they said → what we measured → what it means.

## AI usage declaration (item 9)
> I acknowledge that AI tools were used during the development of this project. I have disclosed the relevant AI tools and their purposes in the AI Usage Log. I remain responsible for the correctness of the application, experimental results, analysis, user testing, and conclusions presented in this report.

| Tool | Purpose | Used for | How we checked it |
|---|---|---|---|
| Claude Code | Programming | Following the reading: streaming, VAD, Whisper, comparing with the passage | [fill, for example: tested with our own voices on date] |
| Claude Code | Experiments | Evaluation code, running it, first analysis | [fill, for example: counted S/D/I by hand for some clips] |
| Claude Code | Writing | First draft of these slides | [fill] |

AI mistakes worth telling: its first streaming version got slower during long sentences, and its first delay measure counted correct words as late. Both showed up in testing and were fixed.

## 18 Conclusion (item 10)
> On clean English speech, yes: the speech recognition had a WER of 2.79% and an update delay of 0.69 s (median) on one laptop, with no outside service. Live transcription was nearly as accurate as giving Whisper the whole clip. Names and unusual words are the main weakness. How much noise, fast speech and accents hurt: [fill]. Whether it tells reading from other speech with real people, and helps lecturers: [fill after the user test].

## Commands

```powershell
conda activate echo-env
pip install -r eval\requirements.txt

# The conditions that are still missing (about 3 minutes each)
python eval\asr_eval.py --limit 40 --only noise10 noise5 noise0 fast150 phone

# All 120 clips, all conditions (an hour or more)
python eval\asr_eval.py

# Through the real API, with the API running
python eval\check_server.py
```

The clips are in `data/asr-test/` on this computer, not in git. `eval/prepare_librispeech.py` says how to make them again.
