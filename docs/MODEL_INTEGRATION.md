# Connecting the trained model

## What runs now

| In the app | Id in `jobs.csv` | Code | What it is |
|---|---|---|---|
| Qwen3-TTS 0.6B, default | `qwen3tts` | `models/qwen3tts/` | Ready-made voice cloner (0.6B Base), **not trained by us** |
| Qwen3-TTS 1.7B | `qwen3tts-1.7b` | `models/qwen3tts/` | The same, larger (1.7B Base), **not trained by us** |
| kNN-VC | `knnvc` | `models/knnvc/` | Ready-made voice converter, **not trained by us** |
| echo-v0 (ours) | `echo-v0` | `models/echo/` | HuBERT and our own voice encoder. Stage 1 (40 epochs), then stage 2 (20 epochs), up to 500 steps each |
| echo-v1 (ours) | `echo-v1` | `models/echo/` | Same design as echo-v0, trained for only 3,200 steps on a CPU |
| echo-v2 (ours) | `echo-v2` | `models/echo/` | XLS-R and ready-made ECAPA, trained with matched pairs, 30,000 steps |
| echo-v3 (ours) | `echo-v3` | `models/echo/` | Same as echo-v2, but with a stronger GAN loss (weight 1.0 instead of 0.125) |

The numbers are names, not dates: echo-v1 was trained on 9 December 2026, one day before echo-v0.

Only add a model when it works. Older rows in `jobs.csv` have other ids: `echo1` and `ours-final` are now `echo-v2`, `echo2` is now `echo-v3`, and `temp` and `temp-stage1` are stages 2 and 1 of echo-v0, run with code we had guessed.

Qwen3-TTS reads the text itself. Our models and kNN-VC convert one voice into another and cannot read text, so a ready-made TTS (Kokoro) speaks the text first. `models/common.py` holds that TTS and the similarity check every model uses.

- **Do not report Qwen3-TTS or kNN-VC scores as results of our model.**
- The weights are not in git. Put `final.pt` in `models/echo-v0/` to `models/echo-v3/`. echo-v0 and echo-v1 also need `speaker_encoder.pt` (the same file for both).
- `models/archive/` (not in git) holds everything the app does not use: the original training output of echo-v0 and echo-v1, the training code of echo-v2 and echo-v3, and the zips. The zip names are one off: `echo-v1.zip` is echo-v0, `echo-v2.zip` is echo-v1, and `echo-v3.zip` is the training code.
- The first run downloads the ready-made models (about 3 GB for Qwen3-TTS 0.6B, 4.5 GB for 1.7B, 2 GB for our model), so it needs internet and takes a while. To get everything at once and work offline after that, run `python api/prepare_offline.py`, also after adding a model.

## Scores

Measured on 2026-12-12 on an RTX 4060 Laptop. Similarity is scored by two speaker models. **ECAPA is not a fair judge for our model**, because our model was trained with it, so the app uses ResNet (`speechbrain/spkrec-resnet-voxceleb`).

**In the app.** Each model reads 14 sentences in the voices of five LibriTTS speakers, one run each. The reference is 5–22 s of that speaker's other clips. The score compares the result with a real clip the model was not given:

| Model | Similarity, ResNet ↑ | Similarity, ECAPA ↑ | Wrong words (Whisper) ↓ | Seconds per second of audio ↓ |
|---|---|---|---|---|
| echo-v2, before the fix of 2026-12-13 | 0.31 | 0.30 | 6% | 0.2 |
| echo-v0, with guessed code | 0.31 | 0.28 | 4% | 0.1 |
| Qwen3-TTS 0.6B | 0.55 | 0.56 | 6% | 0.7 |
| kNN-VC | 0.56 | 0.50 | 11% | 0.1 |
| Kokoro alone, no cloning | 0.15 | 0.14 | 4% | — |

**Our models after the fix.** On 2026-12-13 we replaced our guessed generator with the original one (see below). Both versions read the same 5 sentences in 5 voices (25 results), starting from Kokoro as in the app. Scored by ResNet against another clip of that speaker:

| Model | Target voice ↑ | Kokoro's voice ↓ | Closer to the target |
|---|---|---|---|
| echo-v2, before | 0.28 | 0.26 | 12 of 25 |
| echo-v2, after | 0.32 | 0.20 | 22 of 25 |
| echo-v3, before | 0.29 | 0.27 | 12 of 25 |
| echo-v3, after | 0.36 | 0.23 | 19 of 25 |

These are not the 14 sentences of the table above, so do not mix the two. The 14 sentences, wrong words and speed have not been measured again: [fill].

**Voice conversion only.** The 15 pairs in `models/archive/echo-v0/eval_stage2`, from real speech instead of Kokoro, scored by ResNet:

| Audio | Target voice ↑ | Source voice ↓ | Closer to the target |
|---|---|---|---|
| echo-v2 | 0.24 | 0.38 | 1 of 15 |
| echo-v3 | 0.28 | 0.39 | 4 of 15 |
| echo-v0, its own saved audio | 0.35 | 0.29 | 8 of 15 |
| kNN-VC | 0.61 | 0.17 | 15 of 15 |

Two clips of the same person score 0.64 on average, and clips of different people 0.13. These are small tests. All speakers in the 15 pairs are in the test split of the training code, so our models never heard them in training.

Echo-v2 and echo-v3 were measured again after the fix (before: 7 and 6 of 15). From real speech they now keep more of the original voice. The app always starts from Kokoro, so the 25 results above say more about the app.

**Sample length.** The app takes 20 to 90 s, with a passage of about 30 s. **20 s is a design choice, not a measured optimum:** nothing under 30 s has been scored. Reasons: Qwen3-TTS copies details from at most the first 15 s, and MCD keeps back the last 7–10 s. More than 30 s gives little or nothing. Measured on 2026-12-14: 8 LibriSpeech speakers, 3 sentences each, one run, scored by ResNet against another clip of that speaker. In brackets: how many of the 8 speakers scored higher than with 30 s.

| Model | 30 s | 90 s | 120 s | 300 s |
|---|---|---|---|---|
| Qwen3-TTS 0.6B | 0.662 | 0.656 (5) | 0.666 (4) | 0.657 (4) |
| Qwen3-TTS 1.7B | 0.659 | 0.671 (6) | 0.669 (6) | 0.676 (7) |
| kNN-VC | 0.612 | 0.625 (5) | 0.637 (6) | 0.640 (7) |
| echo-v0 | 0.209 | 0.218 (7) | 0.225 (7) | 0.228 (8) |
| echo-v2 | 0.210 | 0.209 (3) | 0.210 (3) | 0.225 (5) |
| echo-v3 | 0.263 | 0.262 (4) | 0.270 (7) | 0.271 (4) |

The gains are small (0.03 at most), and the default model has none. echo-v1 was not measured. Highest GPU memory in this test: 6.9 GB, for Qwen3-TTS 1.7B.

## How our models are connected

All four use the same generator. The code is in `models/echo/model.py`: `EchoModel` for echo-v2 and echo-v3, `EarlyEchoModel` for echo-v0 and echo-v1. echo-v0 and echo-v1 have not been scored in the tests above with this code: [fill].

The generator, its inputs and the training settings come from the training code: https://github.com/reygish/voice-over-gan (read at commit `4e05ccb`). Echo-v2 is its `step3`, echo-v3 its `step3b`.

| Input | echo-v2 and echo-v3 | echo-v0 and echo-v1 |
|---|---|---|
| What is said, resized to the number of mel frames | XLS-R 300M, layer 15 | HuBERT base, layer 9 |
| Voice, scaled to length 1 | ECAPA, 192 numbers | Our own encoder (`speaker_encoder.pt`), 512 numbers. It learned to copy XTTS embeddings, which the generator was trained with |
| Pitch | pYIN, 65–500 Hz. Log pitch as a z-score per sentence, cut off at ±3, then voiced or not | The same |
| Output scale | `models/echo/mel_stats.json`, a copy of `configs/mel_stats.json` | The same |

Silence at both ends (40 dB below the peak) is cut first.

**What went wrong before.** Until 2026-12-13 we did not have the training code, so the generator in `models/echo/model.py` was rebuilt from the weights. Weights do not say which activations or dilations were used, so `final.pt` loaded without an error while these were wrong: dilations, the gate (GLU instead of tanh × sigmoid), the voice MLP (GELU instead of SiLU), a missing normalisation after the content, an extra one before it, and the mel statistics. The two generators now give exactly the same output (difference 0.0 for both models).

**Scores in the training notebook.** 10 sentences in the voices of all 13 test speakers (130 results), spoken by Kokoro first and scored by WavLM:

| Echo-v3 | Score |
|---|---|
| Similarity to the target voice | 0.89 (two real clips of one person: 0.95) |
| Similarity to Kokoro's voice | 0.60 |
| Closer to the target | 126 of 130 (97%) |
| Wrong words (Whisper small) | 1% |

Compared with echo-v2, echo-v3 is closer to the target in 3.8 percentage points more of the tests, a clear difference. The margin between both voices and the wrong words show no clear difference. This is another judge with another scale, so do not compare these numbers with the tables above. The notebook does not show the scores of echo-v2, `step1`, `step2` and kNN-VC. They may be in `vogan_run/eval/` on the team's Drive: [fill].

## How echo-v2 and echo-v3 were trained

![How echo-v2 and echo-v3 were trained](diagrams/training.svg)

| | |
|---|---|
| Data | LibriTTS `train-clean-100`. Training 213 speakers (7,836 clips), validation 13 (332), test 13 (416). No speaker is in two groups |
| Two kinds of examples | Rebuild a real recording, or turn Kokoro reading the same sentence into that speaker (a matched pair) |
| Matched pairs | Lined up in time with DTW. Dropped if one is more than 1.5 times as long as the other, or if it is among the 5% that line up worst. Chosen half of the time when there is a usable pair. In the log of echo-v3, 46% of the last examples were pairs |
| Voice embedding | From another recording of the same speaker, so it cannot give away the answer |
| Pitch | From the real recording, also for matched pairs |
| Losses (weight) | Mel (10), cepstral (5), change over time (2), feature matching (2), frequency bands (1), voiced or not (0.5), adversarial (0.125 for echo-v2, 1.0 for echo-v3) |
| GAN | Relativistic least-squares loss. Four discriminators: all 80 bands, 0–24, 24–56 and 56–80 |
| Settings | 30,000 steps, batch 32, 172 frames (2 s), AdamW, learning rate 0.0004 (generator) and 0.0002 (discriminator), both down to 0.00002, seed 42 |
| Time | Echo-v3: 203 minutes on Colab. Echo-v2: [fill] |
| XLS-R layer | 15, chosen from 6, 9, 12 and 15 on the validation speakers |

Cancelled in the notebook: training without the GAN (`step4`) and with HuBERT instead of XLS-R. `step2` is echo-v2 without matched pairs; its results are not in the notebook.

## Qwen3-TTS setup

It is the default because it copies voices far better than our model, and gets fewer words wrong than kNN-VC. In `models/qwen3tts/model.py`:

- The voice embedding comes from the whole recording. The model also continues from the first 15 s at most, which needs the words said there, so Whisper writes them down. Using only the embedding scored about the same, but its pitch was further from the real voice (1.7 against 1.2 semitones).
- There are two sizes. Measured on 2026-12-14 on the RTX 4060 Laptop: 10 LibriSpeech speakers, 3 sentences each, one run, compared by ResNet with a real clip the model was not given. Wrong words are counted by Whisper small.en. Do not mix these with the tables above: other speakers and sentences.

  | Size | Similarity ↑ | Wrong words ↓ | Seconds per second of audio, median ↓ | GPU memory reserved, peak |
  |---|---|---|---|---|
  | 0.6B | 0.657 | 0.2% | 0.46 | 4.2 GB |
  | 1.7B | 0.659 | 0.0% | 0.56 | 5.9 GB |

  No real difference in quality in this small test, so 0.6B stays the default: it is faster and leaves more room on an 8 GB card. The memory does not include Whisper small.en, which follows the reading.
- It runs through `faster-qwen3-tts`: same weights, about 10 times faster here than the official `qwen-tts` package (2 s against 20 s for a 4 s sentence). It only works on an NVIDIA GPU. Do not install `qwen-tts` next to it.
- `transformers` is pinned to 5.15.1, because 5.24 breaks the package above.
- Every run sounds slightly different, because the model samples at random.
- With noise added to the reference (10 dB), its similarity drops from 0.57 to 0.39 (ECAPA).

The brief wants the app to run the model we trained. Before handing in, move `is_default=True` to one of our models in `models/registry.py`.

## Steps

Everything happens in `models/`. The API queue, stages, progress bar, metrics and UI already work.

1. Make a folder for the model, for example `models/exp2/`, with an empty `__init__.py`. Put the
   weights there too (git ignores `.pt` files).
2. In `models/exp2/model.py`, write a class with the `VoiceModel` interface from `models/base.py`:

   ```python
   class EchoModel:
       sample_rate = 22050  # the rate your model was trained at
       is_stub = False  # turns on SECS, MCD, RTF and the real UI

       def __init__(self, checkpoint): ...  # load weights, .eval(), move to GPU
       def embed(self, wav): ...  # mono float32 numpy -> 1-D numpy embedding
       def generate_mel(self, text, embedding, progress): ...  # -> mel (any type)
       def vocode(self, mel): ...  # -> mono float32 numpy, -1 to 1
       def voiceprint(self, wav): ...  # -> 1-D numpy, for the similarity score
   ```

   - Call `progress(0..1)` inside the generation loop. It drives the progress bar, and it raises
     when the user presses Cancel, so do not catch that exception.
   - Use `torch.inference_mode()`.
   - `voiceprint` must use a speaker model that was not used in training, otherwise the similarity
     score is too high. Use `common.voiceprint`, as the other models do.

3. Add it to `ENTRIES` in `models/registry.py`, next to the others:

   ```python
   Entry("exp2", "Exp 2", lambda: EchoModel("exp2.pt"), checkpoint="exp2.pt", is_default=True)
   ```

Find the weights relative to the file, for example `Path(__file__).with_name("exp2.pt")`. If only the weights are new, reuse the class, as our models do.

Restart the API after changing anything in `models/`: `--reload` only watches `api/`.

Models load on first use and only one stays in memory (8 GB VRAM).

Use a CUDA build of PyTorch: `python -c "import torch; print(torch.cuda.is_available())"` must print `True`.
