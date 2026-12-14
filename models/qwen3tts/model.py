"""Qwen3-TTS Base, a ready-made voice cloner, in two sizes. Not trained by the team.

recording -> voice embedding + a short clip of it, with its words written down by Whisper
text + both -> Qwen3-TTS -> audio. It reads the text itself, so Kokoro is not needed.

Qwen team, "Qwen3-TTS Technical Report", 2026. Licence: Apache 2.0.
faster-qwen3-tts runs the same weights with CUDA graphs. Without it, Python cannot keep the GPU
busy and a sentence takes several times longer. It needs an NVIDIA GPU.
"""

import numpy as np
import torch
from faster_qwen3_tts import FasterQwen3TTS
from huggingface_hub import snapshot_download

from models import common

# size: (Hugging Face repository, pinned version)
SIZES = {
    "0.6B": ("Qwen/Qwen3-TTS-12Hz-0.6B-Base", "5d83992436eae1d760afd27aff78a71d676296fc"),
    "1.7B": ("Qwen/Qwen3-TTS-12Hz-1.7B-Base", "fd4b254389122332181a7c3db7f27e918eec64e3"),
}

CLIP_S = 15  # longest clip the model continues from
PAUSE_S = 0.5  # silence after the clip, so its last sound does not leak into the result
CODES_PER_CHAR = 0.9  # 12.5 codes a second, about 14 characters a second


class Qwen3TtsModel:
    sample_rate = 24000
    is_stub = False

    def __init__(self, size: str) -> None:
        repo, revision = SIZES[size]
        self.tts = FasterQwen3TTS.from_pretrained(snapshot_download(repo, revision=revision))
        self.tts.warmup()  # otherwise the first job pays for it
        common.load_checks()

    @torch.inference_mode()
    def embed(self, wav: np.ndarray):
        """Not only an embedding: also the clip as sound codes, and its words."""
        clip = self._clip(wav)
        words = common.transcribe(clip, self.sample_rate)
        clip = np.pad(clip, (0, int(PAUSE_S * self.sample_rate)))
        prompt = self.tts.model.create_voice_clone_prompt(
            (clip, self.sample_rate),
            ref_text=words or None,
            x_vector_only_mode=not words,
        )[0]
        # The clip is short, so take the voice itself from the whole recording.
        model = self.tts.model.model
        parts = [
            model.extract_speaker_embedding(p, self.sample_rate)
            for p in common.pieces(wav, self.sample_rate)
        ]
        prompt.ref_spk_embedding = torch.stack(parts).mean(0)
        return prompt

    def _clip(self, wav: np.ndarray) -> np.ndarray:
        """The start of the recording, cut in the quietest moment so no word is split."""
        end = CLIP_S * self.sample_rate
        if wav.size <= end:
            return wav
        return wav[: common.quietest(wav, end // 2, end, self.sample_rate)]

    def generate_mel(self, text: str, embedding, progress) -> np.ndarray:
        """Returns the waveform: Qwen3-TTS writes sound codes and decodes them in one call."""
        expected = len(text) * CODES_PER_CHAR
        steps = 0

        def count(*_) -> None:
            nonlocal steps
            steps += 1
            progress(min(0.95, steps / expected))  # raises when the user cancels

        # This layer runs once for every code.
        hook = self.tts.model.model.talker.codec_head.register_forward_pre_hook(count)
        try:
            wavs, _ = self.tts.generate_voice_clone(
                text,
                language="English",
                voice_clone_prompt=[embedding],
                # Stops a run that never ends, with room for a slow speaker.
                max_new_tokens=int(50 + 3 * expected),
            )
        finally:
            hook.remove()
        progress(1.0)
        return wavs[0]

    def vocode(self, mel: np.ndarray) -> np.ndarray:
        return mel.astype(np.float32)

    def voiceprint(self, wav: np.ndarray) -> np.ndarray:
        return common.voiceprint(wav, self.sample_rate)
