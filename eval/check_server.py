"""Play clips to the running API in real time, like the browser does, and measure the delay.

    python eval/check_server.py [--clips data/asr-test] [--count 10] [--url ws://127.0.0.1:8000]

This takes as long as the clips do. The update delay is the number the app shows:
the server measures it from a piece of audio coming in to sending a transcript that covers it.
"""

import argparse
import asyncio
import json
import sys
import time
from pathlib import Path

import numpy as np
import websockets

sys.path.insert(0, str(Path(__file__).parent))
from asr_eval import PAUSE_AFTER, ROOT, jiwer, normal, read_clips, spread

RATE = 48000  # what most microphones give
PIECE = RATE // 10


async def play(url: str, wav: np.ndarray) -> tuple[str, list[float], float, dict, float]:
    import librosa

    sound = librosa.resample(wav, orig_sr=16000, target_sr=RATE)
    pcm = (np.clip(sound, -1, 1) * 32767).astype("<i2")
    async with websockets.connect(f"{url}/transcribe") as ws:
        await ws.send(json.dumps({"sample_rate": RATE}))
        ready = json.loads(await ws.recv())
        if ready["type"] != "ready":
            sys.exit(f"The server said: {ready}")
        began = time.perf_counter()
        stopped = None

        async def send() -> None:
            nonlocal stopped
            for i in range(0, pcm.size, PIECE):
                # A microphone gives a piece once it is over, not when it starts.
                await asyncio.sleep(max(0, began + (i + PIECE) / RATE - time.perf_counter()))
                await ws.send(pcm[i : i + PIECE].tobytes())
            await ws.send("stop")
            stopped = time.perf_counter()

        sending = asyncio.create_task(send())
        final, delays, first = [], [], None
        async for data in ws:
            message = json.loads(data)
            if message["type"] == "done":
                await sending
                return " ".join(final), delays, first, message, time.perf_counter() - stopped
            if message["type"] == "error":
                sys.exit(f"The server said: {message}")
            if first is None and (message["stable"] or message["tentative"]):
                first = time.perf_counter() - began
            if message["latency_s"] is not None:
                delays.append(message["latency_s"])
            if message["type"] == "final":
                final.append(message["stable"])


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--clips", type=Path, default=ROOT / "data" / "asr-test")
    parser.add_argument("--count", type=int, default=10)
    parser.add_argument("--url", default="ws://127.0.0.1:8000")
    args = parser.parse_args()

    clips = read_clips(args.clips)
    clips = clips[:: max(1, len(clips) // args.count)][: args.count]  # spread over speakers
    references, heard, delays, firsts, ends = [], [], [], [], []
    for clip in clips:
        wav = np.concatenate([clip["wav"], np.zeros(PAUSE_AFTER, np.float32)])
        text, late, first, summary, after_stop = await play(args.url, wav)
        references.append(normal(clip["text"]))
        heard.append(normal(text) or " ")
        delays += late
        firsts.append(first)
        ends.append(after_stop)
        print(f"{clip['id']}  first words {first:.2f} s  {summary}", flush=True)
    result = {
        "clips": len(clips),
        "wer_percent": round(100 * jiwer.wer(references, heard), 2),
        "update_delay_s": spread(delays),
        "first_words_after_s": spread(firsts),
        "done_after_stop_s": spread(ends),
    }
    print(json.dumps(result, indent=2))
    out = ROOT / "eval" / "results" / "real-time-check.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
