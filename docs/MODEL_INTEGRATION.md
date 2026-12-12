# Connecting the trained model

Only `api/registry.py` needs to change. The queue, stages, progress bar, metrics and UI already work.

1. Put the checkpoints in `checkpoints/` (ignored by git).
2. Write a class with the `VoiceModel` interface:

   ```python
   class EchoModel:
       sample_rate = 22050   # the rate your model was trained at
       is_stub = False       # turns on SECS, RTF and the real UI

       def __init__(self, checkpoint): ...            # load weights, .eval(), move to GPU
       def embed(self, wav): ...                      # mono float32 numpy -> 1-D numpy embedding
       def generate_mel(self, text, embedding, progress): ...  # -> mel (any type)
       def vocode(self, mel): ...                     # -> mono float32 numpy, -1 to 1
   ```

   - Call `progress(0..1)` inside the generation loop. It drives the progress bar, and it raises
     when the user presses Cancel, so do not catch that exception.
   - Use `torch.inference_mode()`.

3. Point the entry at it:

   ```python
   Entry("exp2", "Exp 2", lambda: EchoModel("checkpoints/exp2.pt"),
         checkpoint="exp2.pt", is_default=True)
   ```

Models load on first use and only one stays in memory (8 GB VRAM). Entries can be switched one at a
time; the others keep the placeholder.

Use a CUDA build of PyTorch: `python -c "import torch; print(torch.cuda.is_available())"` must print `True`.
