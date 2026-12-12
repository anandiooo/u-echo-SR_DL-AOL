"""Ready-made parts shared by the models: text-to-speech and the similarity check."""

from functools import cache
from pathlib import Path

import numpy as np
import torch
import torchaudio.functional as AF

from models.base import Progress

PRETRAINED = Path(__file__).parent / "pretrained"  # downloaded once, not in git
DEVICE = "cuda:0" if torch.cuda.is_available() else "cpu"
TTS_RATE = 24000
TTS_VOICE = "af_heart"
JUDGE_RATE = 16000


def speechbrain_options(name: str) -> dict:
    from speechbrain.utils.fetching import LocalStrategy

    # COPY: making symlinks needs admin rights on Windows.
    return {
        "savedir": str(PRETRAINED / name),
        "run_opts": {"device": DEVICE},
        "local_strategy": LocalStrategy.COPY,
    }


@cache
def _tts():
    from kokoro import KPipeline

    return KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M", device=DEVICE)


@cache
def _judge():
    from speechbrain.inference.speaker import EncoderClassifier

    return EncoderClassifier.from_hparams(
        "speechbrain/spkrec-resnet-voxceleb", **speechbrain_options("resnet")
    )


def load_judge() -> None:
    """Load it now, so it does not count towards a job's timings."""
    _judge()


def load() -> None:
    """The same, for models that also need the text-to-speech."""
    _tts()
    _judge()


@torch.inference_mode()
def speak(text: str, rate: int, progress: Progress) -> torch.Tensor:
    """Read text aloud in a standard voice. Takes progress from 0 to 0.3."""
    progress(0.0)
    parts = []
    for result in _tts()(text, voice=TTS_VOICE):
        if result.audio is not None:
            parts.append(result.audio)
        progress(0.3)
    return AF.resample(torch.cat(parts).to(DEVICE), TTS_RATE, rate)


@torch.inference_mode()
def voiceprint(wav: np.ndarray, rate: int) -> np.ndarray:
    """SpeechBrain ResNet embedding. Not ECAPA: our model was trained with that, so it would
    score our model too high."""
    audio = AF.resample(torch.tensor(wav), rate, JUDGE_RATE)
    return _judge().encode_batch(audio[None].to(DEVICE)).flatten().cpu().numpy()
