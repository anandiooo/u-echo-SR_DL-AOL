"""Stand-in for models that are not ready yet."""

import numpy as np

from models.base import Progress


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
