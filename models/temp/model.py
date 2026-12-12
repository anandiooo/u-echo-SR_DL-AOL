"""TEMPORARY voice model, until the final one is ready. Delete this folder when replacing it.

The team's checkpoint converts one voice into another and cannot read text, so:
text -> Kokoro (ready-made TTS) -> our generator -> HiFi-GAN (ready-made vocoder).

The training code was not available. These layers, the mel statistics and the content model were
inferred from the weights and the saved test audio, so output is close to the original, not equal.
Do not report its scores as results of the trained model.
"""

from pathlib import Path

import librosa
import numpy as np
import torch
import torch.nn.functional as F
import torchaudio.functional as AF
from torch import nn

BUNDLE = Path(__file__).with_name("temp-vc.pt")
PRETRAINED = Path(__file__).parent.parent / "pretrained"  # ready-made models, downloaded once
DEVICE = "cuda:0" if torch.cuda.is_available() else "cpu"
RATE, HOP, N_FFT, MELS = 22050, 256, 1024, 80
SPEECH_RATE = 16000  # HuBERT and the speaker check
TTS_RATE = 24000
TTS_VOICE = "af_heart"


class SqueezeExcite(nn.Module):
    def __init__(self, dim: int) -> None:
        super().__init__()
        self.fc1, self.fc2 = nn.Linear(dim, dim // 4), nn.Linear(dim // 4, dim)

    def forward(self, x):
        return x * torch.sigmoid(self.fc2(F.silu(self.fc1(x.mean(2)))))[:, :, None]


class EncoderBlock(nn.Module):
    def __init__(self, dim: int, dilation: int) -> None:
        super().__init__()
        self.conv1 = nn.Conv1d(dim, dim, 3, padding=dilation, dilation=dilation)
        self.conv2 = nn.Conv1d(dim, dim, 3, padding=1)
        self.bn1, self.bn2 = nn.BatchNorm1d(dim), nn.BatchNorm1d(dim)
        self.se = SqueezeExcite(dim)

    def forward(self, x):
        return F.silu(x + self.se(self.bn2(self.conv2(F.silu(self.bn1(self.conv1(x)))))))


class SpeakerEncoder(nn.Module):
    """Normalised mel -> 512-number voice embedding."""

    def __init__(self, dim: int = 192) -> None:
        super().__init__()
        self.stem = nn.Sequential(nn.Conv1d(MELS, dim, 5, padding=2), nn.BatchNorm1d(dim))
        self.blocks = nn.Sequential(*[EncoderBlock(dim, d) for d in (1, 2, 3, 4)])
        self.att = nn.Sequential(nn.Conv1d(dim, 64, 1), nn.Tanh(), nn.Conv1d(64, dim, 1))
        self.proj = nn.Sequential(nn.BatchNorm1d(dim * 2), nn.Linear(dim * 2, 512))

    def forward(self, mel):
        x = self.blocks(F.silu(self.stem(mel)))
        weight = self.att(x).softmax(2)
        mean = (weight * x).sum(2)
        std = ((weight * x * x).sum(2) - mean**2).clamp(min=1e-5).sqrt()
        return F.normalize(self.proj(torch.cat([mean, std], 1)), dim=1)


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
        return x + self.pw_out(F.glu(self.pw_gate(self.adain(self.dwconv(x), speaker)), 1))


class Generator(nn.Module):
    """Speech content + pitch + voice embedding -> normalised mel."""

    def __init__(self, dim: int = 192) -> None:
        super().__init__()
        self.content_bn = nn.Sequential(
            nn.Conv1d(768, 128, 1), nn.InstanceNorm1d(128), nn.GELU(), nn.Conv1d(128, 128, 3, 1, 1)
        )
        self.f0_enc = nn.Sequential(
            nn.Conv1d(2, 64, 5, padding=2), nn.GELU(), nn.Conv1d(64, 64, 3, padding=1), nn.GELU()
        )
        self.in_fuse = nn.Conv1d(dim, dim, 1)
        self.spk_mlp = nn.Sequential(nn.Linear(512, dim), nn.GELU(), nn.Linear(dim, dim), nn.GELU())
        self.blocks = nn.ModuleList(GeneratorBlock(dim, d) for d in (1, 2, 3, 1, 2, 3, 1, 2))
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


class TempModel:
    sample_rate = RATE
    is_stub = False

    def __init__(self, generator: str) -> None:
        from kokoro import KPipeline
        from speechbrain.inference.speaker import EncoderClassifier
        from speechbrain.inference.vocoders import HIFIGAN
        from speechbrain.utils.fetching import LocalStrategy
        from transformers import HubertModel

        if not BUNDLE.exists():
            raise FileNotFoundError(f"{BUNDLE} is missing. See docs/MODEL_INTEGRATION.md.")
        bundle = torch.load(BUNDLE, map_location=DEVICE, weights_only=True)
        self.stats = bundle["stats"]
        self.encoder = SpeakerEncoder().to(DEVICE).eval()
        self.encoder.load_state_dict(bundle["encoder"])
        self.generator = Generator().to(DEVICE).eval()
        self.generator.load_state_dict(bundle[generator])

        # COPY: making symlinks needs admin rights on Windows.
        options = {"run_opts": {"device": DEVICE}, "local_strategy": LocalStrategy.COPY}
        self.vocoder = HIFIGAN.from_hparams(
            "speechbrain/tts-hifigan-libritts-22050Hz",
            savedir=str(PRETRAINED / "hifigan"),
            **options,
        )
        self.judge = EncoderClassifier.from_hparams(
            "speechbrain/spkrec-ecapa-voxceleb", savedir=str(PRETRAINED / "ecapa"), **options
        )
        self.hubert = HubertModel.from_pretrained("facebook/hubert-base-ls960").to(DEVICE).eval()
        self.tts = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M", device=DEVICE)
        self.filters = torch.tensor(
            librosa.filters.mel(sr=RATE, n_fft=N_FFT, n_mels=MELS, fmin=0, fmax=8000),
            device=DEVICE,
        )

    def _mel(self, wav: torch.Tensor) -> torch.Tensor:
        pad = (N_FFT - HOP) // 2
        wav = F.pad(wav[None, None], (pad, pad), mode="reflect")[0, 0]
        window = torch.hann_window(N_FFT, device=wav.device)
        spectrum = torch.stft(wav, N_FFT, HOP, window=window, center=False, return_complex=True)
        return (self.filters @ spectrum.abs()).clamp(min=1e-5).log()

    @torch.inference_mode()
    def embed(self, wav: np.ndarray) -> np.ndarray:
        mel = self._mel(torch.tensor(wav, device=DEVICE))
        mel = (mel - self.stats["mean"][:, None]) / self.stats["std"][:, None]
        return self.encoder(mel[None])[0].cpu().numpy()

    @torch.inference_mode()
    def voiceprint(self, wav: np.ndarray) -> np.ndarray:
        """Separate, ready-made speaker model, so our encoder does not mark its own work."""
        audio = AF.resample(torch.tensor(wav), RATE, SPEECH_RATE)
        return self.judge.encode_batch(audio[None].to(DEVICE)).flatten().cpu().numpy()

    @torch.inference_mode()
    def generate_mel(self, text: str, embedding: np.ndarray, progress) -> torch.Tensor:
        progress(0.0)
        parts = []
        for result in self.tts(text, voice=TTS_VOICE):
            if result.audio is not None:
                parts.append(result.audio)
            progress(0.3)
        speech = AF.resample(torch.cat(parts).to(DEVICE), TTS_RATE, RATE)
        frames = speech.numel() // HOP

        pitch = self._pitch(speech.cpu().numpy(), frames)
        progress(0.7)
        audio = AF.resample(speech, RATE, SPEECH_RATE)
        audio = (audio - audio.mean()) / (audio.var() + 1e-7).sqrt()
        # Layer 9 of HuBERT holds what is said, with little of who says it.
        content = self.hubert(audio[None], output_hidden_states=True).hidden_states[9]
        content = F.layer_norm(content, content.shape[-1:]).transpose(1, 2)
        content = F.interpolate(content, size=frames, mode="linear")
        progress(0.9)

        voice = torch.tensor(embedding, device=DEVICE)[None]
        mel = self.generator(content, pitch, voice)[0]
        progress(1.0)
        return mel * self.stats["out_std"][:, None] + self.stats["out_mean"][:, None]

    @staticmethod
    def _pitch(wav: np.ndarray, frames: int) -> torch.Tensor:
        """Two channels: log pitch relative to the speaker's average, and voiced or not."""
        f0, voiced, _ = librosa.pyin(
            wav, sr=RATE, fmin=60, fmax=500, frame_length=N_FFT, hop_length=HOP
        )
        log_f0 = np.zeros(f0.size, np.float32)
        if voiced.any():
            log_f0[voiced] = np.log(f0[voiced]) - np.log(f0[voiced]).mean()
        pitch = torch.tensor(np.stack([log_f0, voiced.astype(np.float32)]), device=DEVICE)
        return F.interpolate(pitch[None], size=frames)

    @torch.inference_mode()
    def vocode(self, mel: torch.Tensor) -> np.ndarray:
        return self.vocoder.decode_batch(mel[None]).flatten().cpu().numpy()
