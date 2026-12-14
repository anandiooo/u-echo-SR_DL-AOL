"""Live speech recognition: Whisper, run again and again on the sentence being spoken.

Whisper is not a streaming model: it reads a finished piece of audio. To make it live we
1. let a voice activity detector (Silero VAD) find where speech starts and stops,
2. transcribe the sentence so far about twice a second, while the speaker is still talking,
3. mark words as stable once two transcripts in a row agree on them, and give those to Whisper
   as already written, so each pass only writes the new words and long sentences stay fast,
4. transcribe the whole sentence once more when the speaker pauses, and start a new one.
"""

import re
import time
from collections import deque
from dataclasses import dataclass
from functools import cache

import numpy as np
import torch

from models.common import DEVICE, quietest

MODEL = "openai/whisper-small.en"
RATE = 16000
WINDOW = 512  # samples the VAD looks at: 32 ms

SPEECH_ON = 0.5  # VAD probability that starts a sentence
SPEECH_OFF = 0.35  # lower, so a soft word does not end it
PRE_ROLL = int(0.3 * RATE)  # kept from before the VAD noticed, so first sounds are not cut off
PAUSE = int(0.6 * RATE)  # silence that ends a sentence
MIN_SPEECH = int(0.25 * RATE)  # shorter than this is a click or a cough
STEP = int(0.5 * RATE)  # new audio needed before transcribing again
MAX_SENTENCE = 15 * RATE  # keeps every pass short, also for people who never pause
TOKENS_PER_SECOND = 8  # normal speech needs about 4; the limit stops Whisper repeating itself


@cache
def _whisper(name: str):
    from transformers import WhisperForConditionalGeneration, WhisperProcessor

    dtype = torch.float16 if DEVICE != "cpu" else torch.float32
    model = WhisperForConditionalGeneration.from_pretrained(name, dtype=dtype).to(DEVICE).eval()
    return WhisperProcessor.from_pretrained(name), model


@cache
def _vad():
    from silero_vad import load_silero_vad

    return load_silero_vad()


def load(name: str = MODEL) -> None:
    """Load both models and run them once, because the first run is slow."""
    with torch.inference_mode():
        _vad()(torch.zeros(WINDOW), RATE)
    transcribe(np.zeros(RATE, np.float32), name)


@torch.inference_mode()
def transcribe(wav: np.ndarray, name: str = MODEL, written: str = "") -> str:
    """The words in up to 30 s of 16 kHz speech. `written` is the start of the transcript, if it
    is known already: Whisper continues from there."""
    processor, model = _whisper(name)
    inputs = processor(wav, sampling_rate=RATE, return_tensors="pt")
    tokens = processor.tokenizer
    start = tokens.convert_tokens_to_ids(["<|startoftranscript|>", "<|notimestamps|>"])
    if written:
        start += tokens.encode(" " + written, add_special_tokens=False)
    ids = model.generate(
        inputs.input_features.to(DEVICE, model.dtype),
        decoder_input_ids=torch.tensor([start], device=DEVICE),
        max_length=len(start) + 10 + int(wav.size / RATE * TOKENS_PER_SECOND),
    )[0].tolist()
    if ids[: len(start)] != start:  # some versions of transformers return only the new tokens
        ids = start + ids
    return tokens.decode(ids, skip_special_tokens=True).strip()


def _key(word: str) -> str:
    return re.sub(r"[^\w]", "", word).lower()


def agreed(before: list[str], now: list[str]) -> int:
    """How many words at the start are the same in both, ignoring case and punctuation."""
    count = 0
    for a, b in zip(before, now, strict=False):
        if _key(a) != _key(b):
            break
        count += 1
    return count


@dataclass
class Update:
    """One new transcript of the current sentence."""

    final: bool
    stable: str  # words two passes in a row agreed on; all words when final
    tentative: str  # newer words, which may still change
    heard: int  # position in the stream, in samples, up to which audio was used
    seconds: float  # time this pass took


class LiveTranscriber:
    """Turns a stream of 16 kHz audio into updates.

    `feed` may be called from another thread than `step`. Call `step` until it returns None.
    Audio that arrives while a pass runs waits for the next one, so a slow pass means fewer
    updates, not a growing delay.
    """

    def __init__(self, name: str = MODEL):
        self._name = name
        self._inbox: deque[np.ndarray] = deque()
        self._rest = np.zeros(0, np.float32)  # less than one VAD window
        self._recent = np.zeros(0, np.float32)  # pre-roll, while nobody speaks
        self._sentence: list[np.ndarray] | None = None  # None while nobody speaks
        self._length = self._voiced = self._silence = 0  # samples, of the current sentence
        self._decoded = 0  # length at the last pass
        self._previous: list[str] = []  # words of the last pass
        self._stable = 0  # how many of them are stable
        self._ended: deque[tuple[np.ndarray, int]] = deque()  # audio, position in the stream
        self._position = 0
        self._closed = False
        _vad().reset_states()

    @property
    def speaking(self) -> bool:
        return self._sentence is not None

    def feed(self, samples: np.ndarray) -> None:
        self._inbox.append(samples)

    def close(self) -> None:
        """No more audio: the next steps finish the last sentence."""
        self._closed = True

    @torch.inference_mode()
    def step(self) -> Update | None:
        """Run one pass if there is something new to transcribe."""
        closed = self._closed  # read before the inbox, so nothing is fed after it
        self._listen()
        if closed and self._sentence is not None:
            self._end()
        if self._ended:
            audio, position = self._ended.popleft()
            return self._pass(audio, position, final=True)
        if self._sentence is not None and self._length - self._decoded >= STEP:
            self._decoded = self._length
            return self._pass(np.concatenate(self._sentence), self._position, final=False)
        return None

    def _pass(self, audio: np.ndarray, position: int, final: bool) -> Update:
        # All but the last stable word, because its punctuation may still change.
        written = "" if final else " ".join(self._previous[: max(0, self._stable - 1)])
        started = time.perf_counter()
        text = transcribe(audio, self._name, written)
        seconds = time.perf_counter() - started
        words = text.split()
        if final:
            self._previous = []
            self._stable = 0
            return Update(True, text, "", position, seconds)
        count = self._stable = agreed(self._previous, words)
        self._previous = words
        return Update(False, " ".join(words[:count]), " ".join(words[count:]), position, seconds)

    def _listen(self) -> None:
        parts = [self._rest]
        while self._inbox:
            parts.append(self._inbox.popleft())
        audio = np.concatenate(parts)
        whole = audio.size // WINDOW * WINDOW
        self._rest = audio[whole:]
        for window in audio[:whole].reshape(-1, WINDOW):
            self._position += WINDOW
            self._hear(window, float(_vad()(torch.from_numpy(window.copy()), RATE)))

    def _hear(self, window: np.ndarray, speech: float) -> None:
        if self._sentence is None:
            self._recent = np.concatenate([self._recent, window])[-PRE_ROLL:]
            if speech >= SPEECH_ON:
                self._start(self._recent)
                self._voiced = WINDOW
            return
        self._sentence.append(window)
        self._length += WINDOW
        if speech >= SPEECH_OFF:
            self._voiced += WINDOW
            self._silence = 0
        else:
            self._silence += WINDOW
        if self._silence >= PAUSE:
            self._end()
        elif self._length >= MAX_SENTENCE:
            self._split()

    def _start(self, audio: np.ndarray) -> None:
        self._sentence = [audio]
        self._length = audio.size
        self._silence = self._decoded = 0
        self._recent = np.zeros(0, np.float32)

    def _end(self) -> None:
        if self._voiced >= MIN_SPEECH:
            self._ended.append((np.concatenate(self._sentence), self._position))
        self._sentence = None
        self._length = self._voiced = self._silence = self._decoded = 0

    def _split(self) -> None:
        """Too long without a pause: cut at the quietest moment of the last third."""
        audio = np.concatenate(self._sentence)
        cut = quietest(audio, audio.size * 2 // 3, audio.size, RATE)
        self._ended.append((audio[:cut], self._position))
        self._start(audio[cut:])
        self._voiced = audio.size - cut
