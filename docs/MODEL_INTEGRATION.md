# Connecting the trained model

## What runs now

| In the app | Id in `jobs.csv` | Code | What it is |
|---|---|---|---|
| Qwen3-TTS, default | `qwen3tts` | `models/qwen3tts/` | Ready-made voice cloner (0.6B Base), **not trained by us** |
| kNN-VC | `knnvc` | `models/knnvc/` | Ready-made voice converter, **not trained by us** |
| echo 1 (ours) | `echo1` | `models/echo1/` | Our voice converter, 30,000 steps |
| echo 2 (ours) | `echo2` | `models/echo2/` | Same design and settings as echo 1, other weights. Uses the code in `models/echo1/` |

Only add a model when it works. Older rows in `jobs.csv` can also have the ids `ours-final` (now `echo1`), and `temp` and `temp-stage1` (our earlier run, now in `models/archive/`).

Qwen3-TTS reads the text itself. Our models and kNN-VC convert one voice into another and cannot read text, so a ready-made TTS (Kokoro) speaks the text first. `models/common.py` holds that TTS and the similarity check every model uses.

- **Do not report Qwen3-TTS or kNN-VC scores as results of our model.**
- The weights are not in git. Put them in `models/echo1/final.pt` and `models/echo2/final.pt`.
- The first run downloads the ready-made models (about 3 GB for Qwen3-TTS, 2 GB for our model), so it needs internet and takes a while.

## Scores

Measured on 2026-12-12 on an RTX 4060 Laptop. Similarity is scored by two speaker models. **ECAPA is not a fair judge for our model**, because our model was trained with it, so the app uses ResNet (`speechbrain/spkrec-resnet-voxceleb`).

**In the app.** Each model reads 14 sentences in the voices of five LibriTTS speakers, one run each. The reference is 5–22 s of that speaker's other clips. The score compares the result with a real clip the model was not given:

| Model | Similarity, ResNet ↑ | Similarity, ECAPA ↑ | Wrong words (Whisper) ↓ | Seconds per second of audio ↓ |
|---|---|---|---|---|
| echo 1 | 0.31 | 0.30 | 6% | 0.2 |
| Our earlier run, stage 2 | 0.31 | 0.28 | 4% | 0.1 |
| Qwen3-TTS | 0.55 | 0.56 | 6% | 0.7 |
| kNN-VC | 0.56 | 0.50 | 11% | 0.1 |
| Kokoro alone, no cloning | 0.15 | 0.14 | 4% | — |

**Voice conversion only.** The 15 pairs in `vc_fix_run/eval_stage2`, from real speech instead of Kokoro, scored by ResNet:

| Audio | Target voice ↑ | Source voice ↓ | Closer to the target |
|---|---|---|---|
| echo 1 | 0.26 | 0.33 | 7 of 15 |
| echo 2 (measured 2026-12-13) | 0.25 | 0.34 | 6 of 15 |
| Our earlier run, its own saved audio | 0.35 | 0.29 | 8 of 15 |
| kNN-VC | 0.61 | 0.17 | 15 of 15 |

Two clips of the same person score 0.64 on average, and clips of different people 0.13. These are small tests, and we do not know if these clips were in the training data of our models. Echo 2 has not been scored on the 14 sentences yet: [fill].

## How our models are connected

Echo 2 uses the settings found for echo 1. They fit it too: rebuilding the 15 source clips of `eval_stage2` gives a correlation of 0.93 for both echo 1 and echo 2.

`models/echo1/final.pt` has the generator and its settings (`xlsr:15`, 30,000 steps, batch 32, seed 42), but not the training code. We found the other inputs by rebuilding 30 real clips and comparing the result with the real spectrogram:

| Input | What fits | Correlation | Other options |
|---|---|---|---|
| What is said | XLS-R 300M, layer 15 | 0.92 | 0.24 with XLSR-53 |
| Voice | ECAPA, scaled to length 1 | 0.92 | 0.03 without scaling |
| Pitch | Log pitch as a z-score per sentence, then voiced or not | 0.92 | Others are nearly as good, so this one is less certain |
| Output scale | The mean and spread saved in our `mel_speaker_encoder.pt` | — | Average offset of 0.08 |

Other pitch and voice settings did not make it copy voices better (0.26 to 0.29), so the limit is most likely the model and not the connection. If you have the training code, check these four against it. Using another person's voice embedding only lowers the correlation from 0.92 to 0.91, so the generator mostly ignores the voice. That is the first thing to fix in the next run.

## Qwen3-TTS setup

It is the default because it copies voices far better than our model, and gets fewer words wrong than kNN-VC. In `models/qwen3tts/model.py`:

- The voice embedding comes from the whole recording. The model also continues from the first 15 s at most, which needs the words said there, so Whisper writes them down. Using only the embedding scored about the same, but its pitch was further from the real voice (1.7 against 1.2 semitones).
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

Find the weights relative to the file, for example `Path(__file__).with_name("exp2.pt")`. If only the weights are new, reuse the class, as echo 2 does.

Restart the API after changing anything in `models/`: `--reload` only watches `api/`.

Models load on first use and only one stays in memory (8 GB VRAM).

Use a CUDA build of PyTorch: `python -c "import torch; print(torch.cuda.is_available())"` must print `True`.
