# Connecting the trained model

## What runs now: a temporary model

`models/temp/model.py` runs the `vc_fix_run` checkpoints, which convert one voice into another. They cannot read text, so the steps are:

text → Kokoro (ready-made TTS) → **our generator** → HiFi-GAN (ready-made vocoder)

- The training code was missing, so the layers and mel statistics were worked out from the weights and the saved test audio. The rebuilt generator's mel has a correlation of 0.91 with that audio, measured on 8 of the 15 test pairs (the same 8 used to work it out).
- **Do not report its scores as results of the trained model.** Its CSV rows are named `temp` and `temp-stage1`.
- It needs `models/temp/temp-vc.pt`, which is not in git. Share that file with the team separately.
- The first run downloads the ready-made models, so it needs internet and takes a while.

To replace it, follow the steps below, then delete the `models/temp/` folder, its two entries and `_temp` in `models/registry.py`, and `kokoro` in `api/requirements.txt` if nothing else uses it.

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
     score is too high. `TempModel` uses SpeechBrain ECAPA; you can copy that.

3. Point its entry in `models/registry.py` at it:

   ```python
   Entry("exp2", "Exp 2", lambda: EchoModel("exp2.pt"), checkpoint="exp2.pt", is_default=True)
   ```

Find the weights relative to the file, as `models/temp/model.py` does: `Path(__file__).with_name("exp2.pt")`.

Restart the API after changing anything in `models/`: `--reload` only watches `api/`.

Models load on first use and only one stays in memory (8 GB VRAM). Entries can be switched one at a
time; the others keep the placeholder.

Use a CUDA build of PyTorch: `python -c "import torch; print(torch.cuda.is_available())"` must print `True`.
