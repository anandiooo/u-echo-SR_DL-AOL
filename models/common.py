"""Ready-made parts shared by the models: text-to-speech, speech-to-text, similarity check."""

import math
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
WHISPER = "openai/whisper-base.en"
WHISPER_RATE = 16000
PIECE_S = 60  # longest audio given to a model at once, so long samples need less memory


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


@cache
def _whisper():
    from transformers import WhisperForConditionalGeneration, WhisperProcessor

    model = WhisperForConditionalGeneration.from_pretrained(WHISPER).to(DEVICE).eval()
    return WhisperProcessor.from_pretrained(WHISPER), model


def load_checks() -> None:
    """Load what scoring needs now, so it does not count towards a job's timings."""
    _judge()
    _whisper()


def load() -> None:
    """The same, for models that also need the text-to-speech."""
    _tts()
    load_checks()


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
def transcribe(wav: np.ndarray, rate: int) -> str:
    """The words in up to 30 s of speech."""
    processor, model = _whisper()
    audio = AF.resample(torch.tensor(wav), rate, WHISPER_RATE).numpy()
    inputs = processor(audio, sampling_rate=WHISPER_RATE, return_tensors="pt")
    ids = model.generate(inputs.input_features.to(DEVICE))
    return processor.batch_decode(ids, skip_special_tokens=True)[0].strip()


def quietest(wav: np.ndarray, start: int, end: int, rate: int) -> int:
    """The quietest moment between two positions: a place to cut without splitting a word."""
    size = rate // 10
    part = wav[start:end]
    frames = part[: part.size // size * size].reshape(-1, size)
    return start + int(np.argmin((frames**2).mean(1))) * size + size // 2


def pieces(wav: np.ndarray, rate: int) -> list[np.ndarray]:
    """A long recording in equal parts of at most PIECE_S. A short one stays whole."""
    return np.array_split(wav, math.ceil(wav.size / (PIECE_S * rate)))


@torch.inference_mode()
def voiceprint(wav: np.ndarray, rate: int) -> np.ndarray:
    """SpeechBrain ResNet embedding. Not ECAPA: our model was trained with that, so it would
    score our model too high."""
    audio = AF.resample(torch.tensor(wav), rate, JUDGE_RATE).numpy()
    parts = [
        _judge().encode_batch(torch.tensor(p, device=DEVICE)[None]).flatten()
        for p in pieces(audio, JUDGE_RATE)
    ]
    return torch.stack(parts).mean(0).cpu().numpy()
