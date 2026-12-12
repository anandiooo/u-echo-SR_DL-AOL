"""The models the app offers. Add a finished model to ENTRIES. See docs/MODEL_INTEGRATION.md."""

from collections.abc import Callable
from dataclasses import dataclass

from models.base import VoiceModel
from models.placeholder import PlaceholderModel


@dataclass(frozen=True)
class Entry:
    id: str
    label: str
    load: Callable[[], VoiceModel]
    checkpoint: str | None = None
    is_default: bool = False


def _temp(generator: str) -> Callable[[], VoiceModel]:
    def load() -> VoiceModel:
        from models.temp.model import TempModel  # slow import, so only when it is used

        return TempModel(generator)

    return load


ENTRIES = {
    e.id: e
    for e in [
        Entry("temp", "Temporary", _temp("stage2"), "temp-vc.pt (stage 2)", is_default=True),
        Entry("temp-stage1", "Temporary, stage 1", _temp("stage1"), "temp-vc.pt (stage 1)"),
        Entry("baseline", "Baseline", PlaceholderModel),
        Entry("exp1", "Exp 1", PlaceholderModel),
        Entry("exp2", "Exp 2", PlaceholderModel),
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
