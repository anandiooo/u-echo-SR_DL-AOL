"""Mel-cepstral distortion (MCD): how far the AI voice is from a real recording, in dB.

It needs the same words from both, and nobody records the sentence they typed. So the model
clones the first part of the sample, reads the words of the last part, and is compared with the
real last part. It never hears that part first. This scores a voice and a model, not a sentence.
"""

from collections.abc import Callable

import librosa
import numpy as np

import audio
from models import common
from models.base import VoiceModel

RATE = 16000  # the lowest rate of our models, so all are scored on the same sound range
N_FFT, HOP, MELS = 1024, 256, 80
COEFFICIENTS = 13  # without the first one, which is loudness
FLOOR_DB = 60  # quieter than this below the peak counts as silence
HELD_OUT_S = (7, 10)  # cut in the quietest moment this far from the end


def measure(
    model: VoiceModel, sample: np.ndarray, noise: int, progress: Callable[[float], None]
) -> float | None:
    """None if there are no words to compare."""
    rate = model.sample_rate
    nearest, farthest = HELD_OUT_S
    cut = common.quietest(sample, sample.size - farthest * rate, sample.size - nearest * rate, rate)
    given, real = sample[:cut], sample[cut:]
    words = common.transcribe(real, rate)
    if not any(c.isalnum() for c in words):
        return None
    progress(0.1)
    voice = model.embed(audio.add_noise(given, noise) if noise else given)
    progress(0.3)
    mel = model.generate_mel(words, voice, lambda p: progress(0.3 + 0.6 * min(1.0, max(0.0, p))))
    return distortion(real, model.vocode(mel), rate)


def distortion(real: np.ndarray, generated: np.ndarray, rate: int) -> float:
    """MCD in dB, after lining up the two in time (DTW), because they speak at other speeds."""
    a, b = _cepstra(real, rate), _cepstra(generated, rate)
    cost = np.sqrt(2 * ((a[:, :, None] - b[:, None, :]) ** 2).sum(0)) * 10 / np.log(10)
    _, path = librosa.sequence.dtw(C=cost)
    return float(cost[path[:, 0], path[:, 1]].mean())


def _cepstra(wav: np.ndarray, rate: int) -> np.ndarray:
    wav = librosa.resample(np.asarray(wav, np.float32), orig_sr=rate, target_sr=RATE)
    wav, _ = librosa.effects.trim(wav, top_db=40)
    mel = librosa.feature.melspectrogram(
        y=wav, sr=RATE, n_fft=N_FFT, hop_length=HOP, n_mels=MELS, power=1
    )
    log_mel = np.log(np.maximum(mel, mel.max() * 10 ** (-FLOOR_DB / 20) + 1e-9))
    cepstra = librosa.feature.mfcc(S=log_mel, n_mfcc=COEFFICIENTS + 1, norm="ortho")
    return cepstra[1:] * np.sqrt(2 / MELS)  # from the orthonormal DCT to cepstrum units
