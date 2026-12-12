# Connecting the trained model

## What runs now

| In the app | Id in `jobs.csv` | Code | What it is |
|---|---|---|---|
| Temporary (kNN-VC), default | `knnvc` | `models/knnvc/` | Ready-made voice converter, **not trained by us** |
| Our model, stage 2 and stage 1 | `temp`, `temp-stage1` | `models/temp/` | The `vc_fix_run` checkpoints |

Both convert one voice into another and cannot read text, so a ready-made TTS (Kokoro) speaks the text first. `models/common.py` holds the TTS and the similarity check they share.

Why kNN-VC is the default: on the 15 pairs in `vc_fix_run/eval_stage2`, scored with SpeechBrain ECAPA (higher is better for the target, lower for the source):

| Audio | Target voice | Source voice | Closer to the target |
|---|---|---|---|
| Our model, original audio | 0.35 | 0.34 | 7 of 15 |
| Our model, as rebuilt here | 0.35 | 0.30 | 12 of 15 |
| kNN-VC | 0.60 | 0.22 | 15 of 15 |

Two clips of the same person score 0.64 on average, and the source and target speakers 0.17.

- **Do not report kNN-VC scores as results of our model.** kNN-VC also builds its output from pieces of the recording it is compared with, which can raise its score in the app.
- "Our model" was rebuilt without its training code, from the weights and the saved test audio. Its mel has a correlation of 0.91 with that audio on the 8 pairs used to work it out, so its scores are not final either.
- "Our model" needs `models/temp/temp-vc.pt`, which is not in git. kNN-VC does not need it.
- The first run downloads the ready-made models (about 1.3 GB for kNN-VC alone), so it needs internet and takes a while.

When the final model is ready, follow the steps below and move `is_default=True` to it. Then delete `models/temp/`, and `models/knnvc/` if you do not want to keep it as a reference, with their entries in `models/registry.py`.

## Steps

Everything happens in `models/`. The API queue, stages, progress bar, metrics and UI already work.

1. Make a folder for the model, for example `models/exp2/`, with an empty `__init__.py`. Put the
   weights there too (git ignores `.pt` files).
2. In `models/exp2/model.py`, write a class with the `VoiceModel` interface from `models/base.py`:

   ```python
   class EchoModel:
       sample_rate = 22050  # the rate your model was trained at
       is_stub = False  # turns on SECS, RTF and the real UI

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

3. Point its entry in `models/registry.py` at it:

   ```python
   Entry("exp2", "Exp 2", lambda: EchoModel("exp2.pt"), checkpoint="exp2.pt", is_default=True)
   ```

Find the weights relative to the file, as `models/temp/model.py` does: `Path(__file__).with_name("exp2.pt")`.

Restart the API after changing anything in `models/`: `--reload` only watches `api/`.

Models load on first use and only one stays in memory (8 GB VRAM). Entries can be switched one at a
time; the others keep the placeholder.

Use a CUDA build of PyTorch: `python -c "import torch; print(torch.cuda.is_available())"` must print `True`.
