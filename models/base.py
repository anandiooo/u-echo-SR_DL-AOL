"""What every voice model must provide."""

from collections.abc import Callable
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

    def voiceprint(self, wav: np.ndarray) -> np.ndarray:
        """Voice embedding for SECS, from a speaker model not used in training.

        Not called on stubs.
        """
