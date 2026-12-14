"""Our models echo-v0 to echo-v3: the voice converters we trained.

All four use the same generator. They differ in what it listens to:
- echo-v0 and echo-v1: HuBERT for what is said, and our own encoder for the voice.
- echo-v2 and echo-v3: XLS-R for what is said, and ready-made ECAPA for the voice. Trained for
  30,000 steps each, echo-v3 with a stronger GAN loss.

They change one voice into another and cannot read text, so:
text -> Kokoro (ready-made TTS) -> our generator -> HiFi-GAN (ready-made vocoder).

The networks and their inputs must match the training code exactly, or the voice is not copied:
https://github.com/reygish/voice-over-gan (vendor/models.py, features.py, cache.py, converters.py).
Weights load without an error even when the activations or dilations are wrong.
"""

import json
from pathlib import Path

import librosa
import numpy as np
import torch
import torch.nn.functional as F
import torchaudio.functional as AF
from torch import nn

from models import common
from models.common import DEVICE

MODELS = Path(__file__).parents[1]
MEL_STATS = Path(__file__).with_name("mel_stats.json")  # from configs/ in the training code
RATE, HOP, N_FFT, MELS = 22050, 256, 1024, 80
SPEECH_RATE = 16000  # XLS-R, HuBERT and ECAPA


def _trim(wav: np.ndarray) -> np.ndarray:
    """Without the silence at both ends, as in training."""
    return librosa.effects.trim(wav, top_db=40)[0]


def _load(path: Path) -> dict:
    """Read a checkpoint without running code from it. Some also hold NumPy numbers."""
    if not path.exists():
        raise FileNotFoundError(f"{path} is missing. See docs/MODEL_INTEGRATION.md.")
    numpy_types = [np._core.multiarray.scalar, np.dtype, np.dtypes.Float64DType]
    with torch.serialization.safe_globals(numpy_types):
        return torch.load(path, map_location="cpu", weights_only=True)


class AdaIN(nn.Module):
    def __init__(self, dim: int) -> None:
        super().__init__()
        self.proj = nn.Linear(dim, dim * 2)

    def forward(self, x, speaker):
        scale, shift = self.proj(speaker)[:, :, None].chunk(2, 1)
        return F.instance_norm(x) * (1 + scale) + shift


class GeneratorBlock(nn.Module):
    def __init__(self, dim: int, dilation: int) -> None:
        super().__init__()
        self.dwconv = nn.Conv1d(dim, dim, 7, padding=3 * dilation, dilation=dilation, groups=dim)
        self.adain = AdaIN(dim)
        self.pw_gate, self.pw_out = nn.Conv1d(dim, dim * 2, 1), nn.Conv1d(dim, dim, 1)

    def forward(self, x, speaker):
        a, b = self.pw_gate(self.adain(self.dwconv(x), speaker)).chunk(2, 1)
        return x + self.pw_out(torch.tanh(a) * torch.sigmoid(b))


class Generator(nn.Module):
    """Speech content + pitch + voice embedding -> normalised mel."""

    def __init__(self, content: int, speaker: int, dim: int = 192) -> None:
        super().__init__()
        self.content_bn = nn.Sequential(
            nn.Conv1d(content, 128, 1),
            nn.InstanceNorm1d(128),
            nn.GELU(),
            nn.Conv1d(128, 128, 3, padding=1),
            nn.InstanceNorm1d(128),
            nn.GELU(),
        )
        self.f0_enc = nn.Sequential(
            nn.Conv1d(2, 64, 5, padding=2), nn.GELU(), nn.Conv1d(64, 64, 3, padding=1), nn.GELU()
        )
        self.in_fuse = nn.Conv1d(dim, dim, 1)
        self.spk_mlp = nn.Sequential(
            nn.Linear(speaker, dim), nn.SiLU(), nn.Linear(dim, dim), nn.SiLU()
        )
        self.blocks = nn.ModuleList(GeneratorBlock(dim, d) for d in (1, 2, 4, 1, 1, 2, 4, 1))
        self.out_adain = AdaIN(dim)
        self.mel_head = nn.Sequential(
            nn.GELU(), nn.Conv1d(dim, dim, 3, padding=1), nn.GELU(), nn.Conv1d(dim, MELS, 1)
        )
        self.vuv_head = nn.Conv1d(dim, 1, 1)  # training only; kept so the weights load strictly

    def forward(self, content, pitch, embedding):
        x = self.in_fuse(torch.cat([self.content_bn(content), self.f0_enc(pitch)], 1))
        speaker = self.spk_mlp(embedding)
        for block in self.blocks:
            x = block(x, speaker)
        return self.mel_head(self.out_adain(x, speaker))


class SqueezeExcite(nn.Module):
    def __init__(self, dim: int) -> None:
        super().__init__()
        self.fc1, self.fc2 = nn.Linear(dim, dim // 4), nn.Linear(dim // 4, dim)

    def forward(self, x):
        return x * torch.sigmoid(self.fc2(F.silu(self.fc1(x.mean(2)))))[:, :, None]


class EncoderBlock(nn.Module):
    def __init__(self, dim: int, dilation: int) -> None:
        super().__init__()
        self.conv1, self.conv2 = (
            nn.Conv1d(dim, dim, 3, padding=dilation, dilation=dilation) for _ in range(2)
        )
        self.bn1, self.bn2 = nn.BatchNorm1d(dim), nn.BatchNorm1d(dim)
        self.se = SqueezeExcite(dim)

    def forward(self, x):
        return F.silu(x + self.se(self.bn2(self.conv2(F.silu(self.bn1(self.conv1(x)))))))


class SpeakerEncoder(nn.Module):
    """Normalised mel -> 512-number voice embedding. Only for echo-v0 and echo-v1."""

    def __init__(self, dim: int = 192) -> None:
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv1d(MELS, dim, 5, padding=2), nn.BatchNorm1d(dim), nn.SiLU()
        )
        self.blocks = nn.Sequential(*[EncoderBlock(dim, d) for d in (1, 2, 3, 1)])
        self.att = nn.Sequential(nn.Conv1d(dim, 64, 1), nn.Tanh(), nn.Conv1d(64, dim, 1))
        self.proj = nn.Sequential(nn.BatchNorm1d(dim * 2), nn.Linear(dim * 2, 512))

    def forward(self, mel):
        x = self.blocks(self.stem(mel))
        weight = self.att(x).softmax(2)
        mean = (x * weight).sum(2)
        std = ((x - mean[:, :, None]) ** 2 * weight).sum(2).clamp(min=1e-5).sqrt()
        return F.normalize(self.proj(torch.cat([mean, std], 1)), dim=1)


class EchoModel:
    """echo-v2 and echo-v3."""

    sample_rate = RATE
    is_stub = False
    content_model = "facebook/wav2vec2-xls-r-300m"
    content_revision = "1a640f32ac3e39899438a2931f9924c02f080a54"
    content_layer = 15  # "xlsr:15" in the config saved in final.pt
    content_size, speaker_size = 1024, 192

    def __init__(self, folder: str) -> None:
        """folder: where final.pt is, inside models/."""
        from speechbrain.inference.vocoders import HIFIGAN
        from transformers import AutoModel

        self.generator = Generator(self.content_size, self.speaker_size)
        self.generator.load_state_dict(_load(MODELS / folder / "final.pt")["gen"])
        self.generator.to(DEVICE).eval()
        stats = json.loads(MEL_STATS.read_text())
        self.mean = torch.tensor(stats["mean"], device=DEVICE)[:, None]
        self.std = torch.tensor(stats["std"], device=DEVICE)[:, None]

        self._load_encoder(MODELS / folder)
        self.vocoder = HIFIGAN.from_hparams(
            "speechbrain/tts-hifigan-libritts-22050Hz", **common.speechbrain_options("hifigan")
        )
        self.content = AutoModel.from_pretrained(self.content_model, revision=self.content_revision)
        # Later layers are not used. Keep one extra: the output of the last one is normalised.
        layers = self.content.encoder.layers
        self.content.encoder.layers = layers[: self.content_layer + 1]
        self.content.to(DEVICE).eval()
        common.load()

    def _load_encoder(self, folder: Path) -> None:
        from speechbrain.inference.speaker import EncoderClassifier

        self.encoder = EncoderClassifier.from_hparams(
            "speechbrain/spkrec-ecapa-voxceleb", **common.speechbrain_options("ecapa")
        )

    @torch.inference_mode()
    def embed(self, wav: np.ndarray) -> np.ndarray:
        parts = []
        for piece in common.pieces(_trim(wav), RATE):
            audio = AF.resample(torch.tensor(piece, device=DEVICE), RATE, SPEECH_RATE)
            parts.append(F.normalize(self.encoder.encode_batch(audio[None]).flatten(), dim=0))
        return F.normalize(torch.stack(parts).mean(0), dim=0).cpu().numpy()

    def voiceprint(self, wav: np.ndarray) -> np.ndarray:
        return common.voiceprint(wav, RATE)

    @torch.inference_mode()
    def generate_mel(self, text: str, embedding: np.ndarray, progress) -> torch.Tensor:
        speech = _trim(common.speak(text, RATE, progress).cpu().numpy())
        frames = 1 + speech.size // HOP

        pitch = self._pitch(speech, frames)
        progress(0.7)
        content = self._content(torch.tensor(speech, device=DEVICE), frames)
        progress(0.9)

        mel = self.generator(content, pitch, torch.tensor(embedding, device=DEVICE)[None])[0]
        progress(1.0)
        return mel * self.std + self.mean

    def _content(self, speech: torch.Tensor, frames: int) -> torch.Tensor:
        """What is said, with little of who says it."""
        audio = AF.resample(speech, RATE, SPEECH_RATE)
        audio = (audio - audio.mean()) / (audio.var() + 1e-7).sqrt()
        states = self.content(audio[None], output_hidden_states=True).hidden_states
        content = states[self.content_layer]
        return F.interpolate(content.transpose(1, 2), size=frames, mode="linear")

    @staticmethod
    def _pitch(wav: np.ndarray, frames: int) -> torch.Tensor:
        """Two channels: log pitch as a z-score within the sentence, and voiced or not."""
        f0, voiced, _ = librosa.pyin(
            wav, sr=RATE, fmin=65, fmax=500, frame_length=N_FFT, hop_length=HOP
        )
        z = np.zeros(f0.size, np.float32)
        if voiced.sum() > 2:
            log_f0 = np.log(f0[voiced])
            z[voiced] = np.clip((log_f0 - log_f0.mean()) / (log_f0.std() + 1e-4), -3, 3)
        pitch = np.stack([z, voiced.astype(np.float32)])[:, :frames]
        return torch.tensor(pitch, device=DEVICE)[None]

    @torch.inference_mode()
    def vocode(self, mel: torch.Tensor) -> np.ndarray:
        return self.vocoder.decode_batch(mel[None]).flatten().cpu().numpy()


class EarlyEchoModel(EchoModel):
    """echo-v0 and echo-v1: HuBERT, and a voice encoder we trained ourselves."""

    content_model = "facebook/hubert-base-ls960"
    content_revision = "dba3bb02fda4248b6e082697eee756de8fe8aa8a"
    content_layer = 9
    content_size, speaker_size = 768, 512

    def _load_encoder(self, folder: Path) -> None:
        self.encoder = SpeakerEncoder()
        self.encoder.load_state_dict(_load(folder / "speaker_encoder.pt")["model"])
        self.encoder.to(DEVICE).eval()

    @torch.inference_mode()
    def embed(self, wav: np.ndarray) -> np.ndarray:
        mel = librosa.feature.melspectrogram(
            y=_trim(wav), sr=RATE, n_fft=N_FFT, hop_length=HOP, n_mels=MELS, fmax=8000, power=1.0
        )
        mel = torch.tensor(np.log(np.clip(mel, 1e-5, None)), dtype=torch.float32, device=DEVICE)
        mel = (mel - self.mean) / self.std
        count = len(common.pieces(wav, RATE))
        parts = [self.encoder(part[None])[0] for part in mel.tensor_split(count, dim=1)]
        return F.normalize(torch.stack(parts).mean(0), dim=0).cpu().numpy()
