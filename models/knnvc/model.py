"""Comparison: kNN-VC, a ready-made voice converter. Not trained by the team.

text -> Kokoro (ready-made TTS) -> kNN-VC -> audio

Every moment of the spoken text is replaced by the most similar moments of the user's recording.
Baas, van Niekerk and Kamper, "Voice Conversion With Just Nearest Neighbors", Interspeech 2023.
"""

import numpy as np
import torch

from models import common

# Pinned to the commit we read, because torch.hub runs the repository's code.
REPO = "bshall/knn-vc:c616845c4e309e24d5927f15adbdf277a3d65358"


class KnnVcModel:
    sample_rate = 16000
    is_stub = False

    def __init__(self) -> None:
        torch.hub.set_dir(str(common.PRETRAINED / "hub"))
        self.knnvc = torch.hub.load(
            REPO, "knn_vc", device=common.DEVICE, trust_repo=True, skip_validation=True
        )
        common.load()

    def embed(self, wav: np.ndarray) -> np.ndarray:
        """Not one embedding but a feature per 20 ms of speech: the pool to pick from."""
        # In pieces, because WavLM's memory grows with the square of the length.
        parts = [
            self.knnvc.get_features(torch.tensor(p)).cpu().numpy()
            for p in common.pieces(wav, self.sample_rate)
        ]
        return np.concatenate(parts)

    def generate_mel(self, text: str, embedding: np.ndarray, progress) -> torch.Tensor:
        """Returns the converted waveform: kNN-VC matches and vocodes in one step."""
        speech = common.speak(text, self.sample_rate, progress)
        query = self.knnvc.get_features(speech)
        progress(0.6)
        wav = self.knnvc.match(query, torch.tensor(embedding), topk=4)
        progress(1.0)
        return wav

    def vocode(self, mel: torch.Tensor) -> np.ndarray:
        return mel.cpu().numpy()

    def voiceprint(self, wav: np.ndarray) -> np.ndarray:
        return common.voiceprint(wav, self.sample_rate)
