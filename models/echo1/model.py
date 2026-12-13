"""Our models echo 1 and echo 2: the voice converters we trained (30,000 steps each).

Both have the same design, so echo 2 uses this code too. It was trained with a stronger GAN loss.

It changes one voice into another and cannot read text, so:
text -> Kokoro (ready-made TTS) -> our generator -> HiFi-GAN (ready-made vocoder).

The generator and its inputs must match the training code exactly, or the voice is not copied:
https://github.com/reygish/voice-over-gan (vendor/models.py, features.py, cache.py).
final.pt loads without an error even when the activations or dilations are wrong.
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
SPEECH_RATE = 16000  # XLS-R and ECAPA
XLSR = "facebook/wav2vec2-xls-r-300m"
XLSR_REVISION = "1a640f32ac3e39899438a2931f9924c02f080a54"
XLSR_LAYER = 15  # "xlsr:15" in the config saved in final.pt


def _trim(wav: np.ndarray) -> np.ndarray:
    """Without the silence at both ends, as in training."""
    return librosa.effects.trim(wav, top_db=40)[0]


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

    def __init__(self, dim: int = 192, content: int = 1024, speaker: int = 192) -> None:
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


class EchoModel:
    sample_rate = RATE
    is_stub = False

    def __init__(self, folder: str) -> None:
        """folder: where final.pt is, inside models/."""
        from speechbrain.inference.speaker import EncoderClassifier
        from speechbrain.inference.vocoders import HIFIGAN
        from transformers import Wav2Vec2Model

        checkpoint = MODELS / folder / "final.pt"
        if not checkpoint.exists():
            raise FileNotFoundError(f"{checkpoint} is missing. See docs/MODEL_INTEGRATION.md.")
        self.generator = Generator()
        self.generator.load_state_dict(
            torch.load(checkpoint, map_location="cpu", weights_only=True)["gen"]
        )
        self.generator.to(DEVICE).eval()
        stats = json.loads(MEL_STATS.read_text())
        self.mean = torch.tensor(stats["mean"], device=DEVICE)[:, None]
        self.std = torch.tensor(stats["std"], device=DEVICE)[:, None]

        self.encoder = EncoderClassifier.from_hparams(
            "speechbrain/spkrec-ecapa-voxceleb", **common.speechbrain_options("ecapa")
        )
        self.vocoder = HIFIGAN.from_hparams(
            "speechbrain/tts-hifigan-libritts-22050Hz", **common.speechbrain_options("hifigan")
        )
        self.xlsr = Wav2Vec2Model.from_pretrained(XLSR, revision=XLSR_REVISION)
        # Later layers are not used. Keep one extra: the output of the last one is normalised.
        self.xlsr.encoder.layers = self.xlsr.encoder.layers[: XLSR_LAYER + 1]
        self.xlsr.to(DEVICE).eval()
        common.load()

    @torch.inference_mode()
    def embed(self, wav: np.ndarray) -> np.ndarray:
        audio = AF.resample(torch.tensor(_trim(wav), device=DEVICE), RATE, SPEECH_RATE)
        return F.normalize(self.encoder.encode_batch(audio[None]).flatten(), dim=0).cpu().numpy()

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
        content = self.xlsr(audio[None], output_hidden_states=True).hidden_states[XLSR_LAYER]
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
