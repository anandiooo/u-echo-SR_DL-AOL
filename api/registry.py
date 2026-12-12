"""Available models. This is the only file to change when the trained models are ready.

See docs/MODEL_INTEGRATION.md. Until then every entry runs PlaceholderModel.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Protocol

import numpy as np

Progress = Callable[[float], None]


class VoiceModel(Protocol):
    """What the pipeline needs. Audio is mono float32 between -1 and 1."""

    sample_rate: int
    is_stub: bool

    def embed(self, wav: np.ndarray) -> np.ndarray:
        """Speaker encoder: audio to a 1-D voice embedding."""

    def generate_mel(self, text: str, embedding: np.ndarray, progress: Progress) -> Any:
        """Generator: text to mel-spectrogram.

        Call progress(0..1) often. It also raises when the user cancels.
        """

    def vocode(self, mel: Any) -> np.ndarray:
        """Vocoder: mel-spectrogram to audio."""


class PlaceholderModel:
    """Hums at the speaker's pitch, one note per syllable. Not speech and not a result."""

    sample_rate = 22050
    is_stub = True

    def embed(self, wav: np.ndarray) -> np.ndarray:
        """Return only the median pitch in Hz, from autocorrelation of loud frames."""
        size = 2048
        frames = wav[: wav.size // size * size].reshape(-1, size)
        loud = frames[np.argsort(-np.mean(frames**2, axis=1))[:40]]
        low, high = self.sample_rate // 350, self.sample_rate // 75
        pitches = []
        for frame in loud:
            spectrum = np.fft.rfft(frame - frame.mean(), size * 2)
            corr = np.fft.irfft(np.abs(spectrum) ** 2)
            pitches.append(self.sample_rate / (low + int(np.argmax(corr[low:high]))))
        return np.array([np.median(pitches)], dtype=np.float32)

    def generate_mel(self, text: str, embedding: np.ndarray, progress: Progress) -> np.ndarray:
        pitch = float(embedding[0])
        t = np.arange(int(self.sample_rate * 0.18)) / self.sample_rate
        envelope = np.sin(np.pi * t / t[-1]) ** 0.5
        words = text.split()
        parts = []
        for i, word in enumerate(words):
            for j in range(max(1, len(word) // 3)):
                f = pitch * (1 + 0.12 * np.sin(i * 1.7 + j))
                note = sum(np.sin(2 * np.pi * f * k * t) / k**1.5 for k in range(1, 6))
                parts.append(note * envelope)
            parts.append(np.zeros(int(self.sample_rate * 0.07)))
            progress((i + 1) / len(words))
        return np.concatenate(parts)

    def vocode(self, mel: np.ndarray) -> np.ndarray:
        return (mel / max(1e-6, float(np.abs(mel).max())) * 0.5).astype(np.float32)


@dataclass(frozen=True)
class Entry:
    id: str
    label: str
    load: Callable[[], VoiceModel]
    checkpoint: str | None = None
    is_default: bool = False


ENTRIES = {
    e.id: e
    for e in [
        Entry("baseline", "Baseline", PlaceholderModel),
        Entry("exp1", "Exp 1", PlaceholderModel),
        Entry("exp2", "Exp 2", PlaceholderModel, is_default=True),
        Entry("xtts", "XTTS (reference)", PlaceholderModel),
    ]
}

_active: tuple[str, VoiceModel] | None = None


def get(model_id: str) -> VoiceModel:
    """Load a model, keeping one in memory. Only the worker calls this."""
    global _active
    if _active is None or _active[0] != model_id:
        _active = None  # free the old model before loading the next one
        _free_gpu()
        _active = (model_id, ENTRIES[model_id].load())
    return _active[1]


def loaded() -> list[str]:
    return [_active[0]] if _active else []


def _torch():
    try:
        import torch
    except ImportError:
        return None
    return torch if torch.cuda.is_available() else None


def _free_gpu() -> None:
    if torch := _torch():
        import gc

        gc.collect()
        torch.cuda.empty_cache()


def device_info() -> dict:
    if torch := _torch():
        used = round(torch.cuda.memory_allocated() / 1024**3, 2)
        return {"device": torch.cuda.get_device_name(0), "vram_used_gb": used}
    return {"device": "cpu", "vram_used_gb": None}
