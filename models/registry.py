"""The models the app offers. Add a finished model to ENTRIES. See docs/MODEL_INTEGRATION.md."""

from collections.abc import Callable
from dataclasses import dataclass

from models.base import VoiceModel


@dataclass(frozen=True)
class Entry:
    id: str
    label: str
    load: Callable[[], VoiceModel]
    checkpoint: str | None = None
    is_default: bool = False


def _qwen3tts(size: str) -> VoiceModel:
    from models.qwen3tts.model import Qwen3TtsModel  # slow import, so only when it is used

    return Qwen3TtsModel(size)


def _knnvc() -> VoiceModel:
    from models.knnvc.model import KnnVcModel

    return KnnVcModel()


def _early_echo(folder: str) -> VoiceModel:
    from models.echo.model import EarlyEchoModel  # echo-v0 and echo-v1

    return EarlyEchoModel(folder)


def _echo(folder: str) -> VoiceModel:
    from models.echo.model import EchoModel  # echo-v2 and echo-v3

    return EchoModel(folder)


# Only what users need to choose from. Leave out models that are not ready.
ENTRIES = {
    e.id: e
    for e in [
        # Ready-made, not trained by us. Own ids, so CSV rows never mix with our own models.
        Entry(
            "qwen3tts",
            "Qwen3-TTS 0.6B",
            lambda: _qwen3tts("0.6B"),
            "Qwen3-TTS-12Hz-0.6B-Base (ready-made)",
            is_default=True,
        ),
        Entry(
            "qwen3tts-1.7b",
            "Qwen3-TTS 1.7B",
            lambda: _qwen3tts("1.7B"),
            "Qwen3-TTS-12Hz-1.7B-Base (ready-made)",
        ),
        Entry("knnvc", "kNN-VC", _knnvc, "kNN-VC, WavLM-Large (ready-made)"),
        # Trained by us.
        Entry("echo-v0", "echo-v0 (ours)", lambda: _early_echo("echo-v0"), "echo-v0/final.pt"),
        Entry("echo-v1", "echo-v1 (ours)", lambda: _early_echo("echo-v1"), "echo-v1/final.pt"),
        Entry("echo-v2", "echo-v2 (ours)", lambda: _echo("echo-v2"), "echo-v2/final.pt"),
        Entry("echo-v3", "echo-v3 (ours)", lambda: _echo("echo-v3"), "echo-v3/final.pt"),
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
