"""Measure the live speech recognition: how accurate (WER, CER) and how fast (delay, RTF).

    python eval/asr_eval.py                                # all conditions, LibriSpeech clips
    python eval/asr_eval.py --only clean noise10           # some of them
    python eval/asr_eval.py --clips data/our-team --name our-team --only clean

A clips folder holds audio files, each with a .txt file of the same name with the exact words.
The part of the name before the first "-" is the speaker.

Every clip goes through the same LiveTranscriber as the app. Audio arrives in pieces of 0.1 s,
as from the browser. The clock is simulated so we do not have to wait for silence, but every
Whisper pass moves it forward by the time that pass really took on this computer. Network and
browser time are not included; check_server.py measures through the real API.
"""

import argparse
import csv
import json
import sys
import time
from collections import Counter, defaultdict
from datetime import date
from functools import cache
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "api")]

import jiwer  # noqa: E402
import librosa  # noqa: E402
import numpy as np  # noqa: E402
import torch  # noqa: E402

import config  # noqa: E402, F401  (repairs the HTTPS settings before anything downloads)
from models import asr  # noqa: E402

OUT = ROOT / "eval" / "results"
SMALL, BASE = "openai/whisper-small.en", "openai/whisper-base.en"
CHUNK = asr.RATE // 10
PAUSE_AFTER = asr.RATE  # people stop talking before they press stop
SEED = 42

# name: (what it is, model, live or whole clip at once, speed, babble SNR in dB, phone line)
CONDITIONS = {
    "clean": ("Baseline: clean speech", SMALL, True, 1.0, None, False),
    "clean-whole": ("Whole clip at once, not live", SMALL, False, 1.0, None, False),
    "clean-base": ("Smaller model, Whisper base.en", BASE, True, 1.0, None, False),
    "noise20": ("People talking, SNR 20 dB", SMALL, True, 1.0, 20, False),
    "noise10": ("People talking, SNR 10 dB", SMALL, True, 1.0, 10, False),
    "noise5": ("People talking, SNR 5 dB", SMALL, True, 1.0, 5, False),
    "noise0": ("People talking, SNR 0 dB", SMALL, True, 1.0, 0, False),
    "fast125": ("Speaking 1.25 times faster", SMALL, True, 1.25, None, False),
    "fast150": ("Speaking 1.5 times faster", SMALL, True, 1.5, None, False),
    "phone": ("Phone quality, 8 kHz", SMALL, True, 1.0, None, True),
}


# --- Clips and conditions


def read_clips(folder: Path) -> list[dict]:
    clips = []
    for path in sorted(folder.iterdir()):
        words = path.with_suffix(".txt")
        if path.suffix.lower() in (".flac", ".wav", ".mp3") and words.exists():
            wav, _ = librosa.load(path, sr=asr.RATE, mono=True)
            text = words.read_text(encoding="utf-8").strip()
            speaker = path.stem.split("-")[0]
            clips.append({"id": path.stem, "speaker": speaker, "wav": wav, "text": text})
    if not clips:
        sys.exit(f"No clips with a .txt file in {folder}")
    return clips


def babble(clips: list[dict], clip: dict, size: int, rng: np.random.Generator) -> np.ndarray:
    """Six other speakers from the same folder, talking at once."""
    others = [c for c in clips if c["speaker"] != clip["speaker"]]
    total = np.zeros(size, np.float32)
    for i in rng.choice(len(others), 6, replace=len(others) < 6):
        wav = others[i]["wav"]
        total += np.resize(np.roll(wav, rng.integers(wav.size)), size) / np.sqrt(np.mean(wav**2))
    return total


def faster(wav: np.ndarray, speed: float) -> np.ndarray:
    """FFmpeg's atempo: a higher tempo at the same pitch."""
    import av

    graph = av.filter.Graph()
    source = graph.add_abuffer(sample_rate=asr.RATE, format="flt", layout="mono")
    tempo, sink = graph.add("atempo", str(speed)), graph.add("abuffersink")
    source.link_to(tempo)
    tempo.link_to(sink)
    graph.configure()
    frame = av.AudioFrame.from_ndarray(wav[None], format="flt", layout="mono")
    frame.sample_rate, frame.pts = asr.RATE, 0
    graph.push(frame)
    graph.push(None)
    parts = []
    while True:
        try:
            parts.append(graph.pull().to_ndarray().reshape(-1))
        except (av.BlockingIOError, av.EOFError):
            return np.concatenate(parts).astype(np.float32)


def phone_line(wav: np.ndarray) -> np.ndarray:
    """8 kHz and 8-bit mu-law, like a telephone call."""
    low = np.clip(librosa.resample(wav, orig_sr=asr.RATE, target_sr=8000), -1, 1)
    coded = librosa.mu_expand(librosa.mu_compress(low, mu=255, quantize=True), mu=255)
    return librosa.resample(coded.astype(np.float32), orig_sr=8000, target_sr=asr.RATE)


def apply(clips, clip, speed, snr, phone, rng) -> np.ndarray:
    wav = faster(clip["wav"], speed) if speed != 1 else clip["wav"]
    if phone:
        wav = phone_line(wav)
    power = float(np.mean(wav**2))  # of the speech only, without the pause
    wav = np.concatenate([wav, np.zeros(PAUSE_AFTER, np.float32)])
    if snr is not None:
        noise = babble(clips, clip, wav.size, rng)
        wav = wav + noise * np.sqrt(power / 10 ** (snr / 10) / np.mean(noise**2))
    return np.clip(wav, -1, 1).astype(np.float32)


# --- Words


@cache
def _normalizer():
    from transformers import WhisperProcessor
    from transformers.models.whisper.english_normalizer import EnglishTextNormalizer

    tokenizer = WhisperProcessor.from_pretrained(SMALL).tokenizer
    return EnglishTextNormalizer(tokenizer.english_spelling_normalizer)


def normal(text: str) -> str:
    """Whisper's own rules: lower case, no punctuation, one spelling, numbers as digits."""
    return _normalizer()(text)


@cache
def _aligner():
    import torchaudio

    bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
    return bundle.get_model().to(asr.DEVICE).eval(), bundle.get_labels()


@torch.inference_mode()
def word_ends(clip: dict) -> list[float] | None:
    """When each word of the reference ends, in seconds, found by a separate model (wav2vec 2.0).
    None if the normalised text has a different number of words, so times cannot be matched."""
    import torchaudio.functional as AF

    words = clip["text"].upper().split()
    if len(words) != len(normal(clip["text"]).split()):
        return None
    model, labels = _aligner()
    ids = [[labels.index(c) for c in w if c in labels] for w in words]
    if not all(ids):
        return None
    bar = labels.index("|")
    target = [t for w in ids for t in [*w, bar]][:-1]
    emission, _ = model(torch.from_numpy(clip["wav"])[None].to(asr.DEVICE))
    path, scores = AF.forced_align(emission.log_softmax(-1).cpu(), torch.tensor([target]), blank=0)
    spans = AF.merge_tokens(path[0], scores[0])
    frame = clip["wav"].size / asr.RATE / emission.shape[1]
    ends, at = [], 0
    for w in ids:
        ends.append(spans[at + len(w) - 1].end * frame)
        at += len(w) + 1
    return ends


# --- One clip


def listen(wav: np.ndarray, model: str) -> tuple[str, list[tuple], list[float], float]:
    """Returns the transcript, what was on screen when, the delays, and the seconds of work."""
    live = asr.LiveTranscriber(model)
    chunks = [wav[i : i + CHUNK] for i in range(0, wav.size, CHUNK)]
    clock = work = 0.0
    fed = counted = 0  # chunks given to the transcriber, and chunks already in a transcript
    closed = False
    final: list[str] = []
    screen, delays = [], []
    while True:
        while fed < len(chunks) and (fed + 1) * 0.1 <= clock + 1e-9:
            live.feed(chunks[fed])
            fed += 1
        if fed == len(chunks) and not closed:
            live.close()
            closed = True
        started = time.perf_counter()
        update = live.step()
        took = time.perf_counter() - started
        clock += took
        work += took
        if update is None:
            if closed:
                return " ".join(final), screen, delays, work
            clock = max(clock, (fed + 1) * 0.1)  # wait for the next piece
            continue
        covered = update.heard // CHUNK
        if covered > counted:
            delays.append(clock - (counted + 1) * 0.1)
            counted = covered
        if update.final:
            final.append(update.stable)
            screen.append((clock, " ".join(final), ""))
        else:
            screen.append((clock, " ".join([*final, update.stable]), update.tentative))


def found(words: list[str], text: list[str]) -> set[int]:
    """Which of `words`, by position, are in `text` in the same order. Uses the alignment of WER,
    so one extra word does not make all later ones count as different."""
    if not words or not text:
        return set()
    chunks = jiwer.process_words(" ".join(words), " ".join(text)).alignments[0]
    return {i for c in chunks if c.type == "equal" for i in range(c.ref_start_idx, c.ref_end_idx)}


def word_delays(reference: str, screen: list[tuple], ends: list[float]) -> list[float]:
    """For every word we got right: from its end in the audio until it stood on screen to stay."""
    shown = [(t, normal(f"{stable} {tentative}").split()) for t, stable, tentative in screen]
    if not shown:
        return []
    last = shown[-1][1]
    pairs = jiwer.process_words(reference, " ".join(last) or " ").alignments[0]
    on_screen = [(t, found(last, words)) for t, words in shown]
    delays = []
    for chunk in pairs:
        if chunk.type != "equal":
            continue
        for k in range(chunk.ref_end_idx - chunk.ref_start_idx):
            j = chunk.hyp_start_idx + k
            since = None
            for t, words in reversed(on_screen):
                if j not in words:
                    break
                since = t
            delays.append(since - ends[chunk.ref_start_idx + k])
    return delays


def changes(screen: list[tuple]) -> Counter:
    """How often words on screen were different in the next update."""
    count = Counter()
    for (_, stable, tentative), (_, next_stable, next_tentative) in zip(
        screen, screen[1:], strict=False
    ):
        old, pale = normal(stable).split(), normal(tentative).split()
        new = normal(f"{next_stable} {next_tentative}").split()
        kept = found(old + pale, new)
        count["stable"] += len(old)
        count["stable_changed"] += sum(i not in kept for i in range(len(old)))
        count["tentative"] += len(pale)
        count["tentative_changed"] += sum(len(old) + i not in kept for i in range(len(pale)))
    return count


# --- One condition


def interval(per_clip: list[dict]) -> list[float]:
    """95% confidence interval of the WER: bootstrap over speakers, not clips, because clips of
    one speaker are alike."""
    groups = defaultdict(lambda: [0, 0])
    for c in per_clip:
        groups[c["speaker"]][0] += c["S"] + c["D"] + c["I"]
        groups[c["speaker"]][1] += c["words"]
    data = np.array(list(groups.values()), float)
    picks = np.random.default_rng(SEED).integers(len(data), size=(10_000, len(data)))
    totals = data[picks].sum(1)
    return [
        round(float(x), 2) for x in np.percentile(100 * totals[:, 0] / totals[:, 1], [2.5, 97.5])
    ]


def spread(values: list[float]) -> dict | None:
    if not values:
        return None
    p = np.percentile(values, [50, 95])
    return {"median": round(float(p[0]), 3), "p95": round(float(p[1]), 3)}


def run(name: str, clips: list[dict], folder: Path) -> dict:
    label, model, live, speed, snr, phone = CONDITIONS[name]
    asr.load(model)
    rng = np.random.default_rng(SEED)
    per_clip, delays, shown_after, moved = [], [], [], Counter()
    work = audio = 0.0
    for clip in clips:
        wav = apply(clips, clip, speed, snr, phone, rng)
        if live:
            text, screen, late, seconds = listen(wav, model)
            delays += late
            moved += changes(screen)
            if clip["ends"]:
                ends = [e / speed for e in clip["ends"]]
                shown_after += word_delays(normal(clip["text"]), screen, ends)
        else:
            started = time.perf_counter()
            text = asr.transcribe(wav, model)
            seconds = time.perf_counter() - started
        work += seconds
        audio += wav.size / asr.RATE
        reference, heard = normal(clip["text"]), normal(text)
        m = jiwer.process_words(reference, heard or " ")
        per_clip.append(
            {
                "condition": name,
                "id": clip["id"],
                "speaker": clip["speaker"],
                "words": len(reference.split()),
                "S": m.substitutions,
                "D": m.deletions,
                "I": m.insertions,
                "wer": round(100 * m.wer, 1),
                "reference": reference,
                "transcript": heard,
                "raw_transcript": text,
            }
        )
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / f"{name}.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, per_clip[0])
        writer.writeheader()
        writer.writerows(per_clip)
    total = {k: sum(c[k] for c in per_clip) for k in ("S", "D", "I", "words")}
    result = {
        "condition": label,
        "model": model,
        "clips": len(clips),
        "speakers": len({c["speaker"] for c in clips}),
        "audio_min": round(audio / 60, 1),
        **total,
        "wer_percent": round(100 * (total["S"] + total["D"] + total["I"]) / total["words"], 2),
        "wer_95_interval": interval(per_clip),
        "cer_percent": round(
            100
            * jiwer.cer([c["reference"] for c in per_clip], [c["transcript"] for c in per_clip]),
            2,
        ),
        "rtf": round(work / audio, 3),
    }
    if live:
        result |= {
            "update_delay_s": spread(delays),
            "word_delay_s": spread(shown_after),
            "words_timed": len(shown_after),
            "stable_words_changed_percent": percent(moved, "stable"),
            "tentative_words_changed_percent": percent(moved, "tentative"),
        }
    result["measured"] = {
        "on": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU",
        "date": date.today().isoformat(),
    }
    return result


def percent(count: Counter, kind: str) -> float | None:
    return round(100 * count[f"{kind}_changed"] / count[kind], 1) if count[kind] else None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--clips", type=Path, default=ROOT / "data" / "asr-test")
    parser.add_argument("--name", default="librispeech", help="folder for the results")
    parser.add_argument("--only", nargs="+", choices=CONDITIONS, default=list(CONDITIONS))
    parser.add_argument("--limit", type=int, help="use only the first clips, for a quick try")
    args = parser.parse_args()

    clips = read_clips(args.clips)
    if args.limit:
        clips = clips[:: max(1, len(clips) // args.limit)][: args.limit]
    for clip in clips:
        clip["ends"] = word_ends(clip)
    _aligner.cache_clear()
    torch.cuda.empty_cache()
    print(f"{len(clips)} clips, {sum(c['ends'] is not None for c in clips)} with word times")

    folder = OUT / args.name
    path = folder / "summary.json"
    results = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    for name in args.only:
        results[name] = run(name, clips, folder)
        ordered = {k: results[k] for k in CONDITIONS if k in results}
        path.write_text(json.dumps(ordered, indent=2) + "\n", encoding="utf-8")
        r = results[name]
        print(
            name,
            r["wer_percent"],
            r["wer_95_interval"],
            "CER",
            r["cer_percent"],
            "RTF",
            r["rtf"],
            r.get("update_delay_s"),
            r.get("word_delay_s"),
            flush=True,
        )


if __name__ == "__main__":
    main()
