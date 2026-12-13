"""The four stages from docs/ARCHITECTURE.md, timed as they run."""

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

import numpy as np

import audio
import mcd
import storage
from models import registry

log = logging.getLogger("echo")

STAGES = ["listening", "fingerprint", "writing", "sound"]
# Where each stage starts on the 0-1 progress bar. Writing takes most of the time.
STARTS = {"listening": 0.0, "fingerprint": 0.05, "writing": 0.1, "sound": 0.85}


@dataclass
class Voice:
    id: str
    duration_s: float
    created: float = field(default_factory=time.monotonic)
    # (model id, noise level) -> embedding. Kept after the recording is deleted.
    embeddings: dict[tuple[str, int], Any] = field(default_factory=dict)
    # model id -> voiceprint of the clean recording, for SECS
    voiceprints: dict[str, np.ndarray] = field(default_factory=dict)

    # (model id, noise level) -> MCD, measured along with the embedding
    mcd: dict[tuple[str, int], float | None] = field(default_factory=dict)

    def can_run(self, model_id: str, noise: int) -> bool:
        return (model_id, noise) in self.embeddings or storage.sample_path(self.id).exists()


@dataclass
class Metrics:
    secs: float | None
    mcd: float | None  # of this voice and model, not of this sentence
    rtf: float | None
    seconds_total: float


def run(
    job_id: str,
    voice: Voice,
    text: str,
    model_id: str,
    noise: int,
    on_stage: Callable[[str, float], None],
    on_progress: Callable[[float], None],
) -> Metrics:
    """Generate audio and write it to storage.result_path(job_id). Runs in a worker thread."""
    model = registry.get(model_id)  # loading is not part of the timings
    started = time.perf_counter()

    def enter(stage: str) -> None:
        on_stage(stage, STARTS[stage])

    enter("listening")
    sample = None
    if (model_id, noise) not in voice.embeddings:
        sample = audio.decode(storage.sample_path(voice.id).read_bytes(), model.sample_rate)

    enter("fingerprint")
    if sample is not None:
        heard = audio.add_noise(sample, noise) if noise else sample
        voice.embeddings[model_id, noise] = model.embed(heard)
        if not model.is_stub:
            voice.voiceprints[model_id] = model.voiceprint(sample)

    enter("writing")
    generating = time.perf_counter()
    span = STARTS["sound"] - STARTS["writing"]
    mel = model.generate_mel(
        text,
        voice.embeddings[model_id, noise],
        lambda p: on_progress(STARTS["writing"] + span * min(1.0, max(0.0, p))),
    )

    enter("sound")
    wav = model.vocode(mel)
    generated = time.perf_counter() - generating
    audio.write_wav(storage.result_path(job_id), wav, model.sample_rate)

    secs = rtf = None
    if not model.is_stub:  # a placeholder must never produce scores
        # Compare with the clean voice, also when noise was added to the sample.
        secs = _cosine(voice.voiceprints[model_id], model.voiceprint(wav))
        rtf = generated / (wav.size / model.sample_rate)
    total = time.perf_counter() - started  # without the extra sentence made for MCD

    if sample is not None and not model.is_stub:
        voice.mcd[model_id, noise] = _mcd(model, sample, noise, on_progress)
    return Metrics(secs, voice.mcd.get((model_id, noise)), rtf, total)


def _mcd(model, sample: np.ndarray, noise: int, on_progress) -> float | None:
    """A failed score must not lose the audio, which is ready by now."""
    try:
        return mcd.measure(model, sample, noise, lambda p: on_progress(0.9 + 0.09 * p))
    except Exception:
        on_progress(0.99)  # raises again if the user cancelled
        log.exception("Could not measure MCD")
        return None


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    a, b = np.ravel(a), np.ravel(b)
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
