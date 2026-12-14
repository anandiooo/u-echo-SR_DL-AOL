"""Speech recognition while someone records their voice, over a WebSocket.

The messages are described in docs/ARCHITECTURE.md.
"""

import asyncio
import logging
import time
from collections import deque
from urllib.parse import urlsplit

import av
import numpy as np
from fastapi import WebSocket, WebSocketDisconnect

import config
import errors
import storage
from models import asr

log = logging.getLogger("echo")

SAMPLE_RATES = range(8000, 96001)
IDLE_S = 0.03  # wait between looks at the inbox
GPU_WAIT_S = 4
SILENT_CLIENT_S = 15  # the browser sends audio all the time, also when nobody talks


def same_site(ws: WebSocket) -> bool:
    """CORS does not cover WebSockets, so check here that our own page opened this one."""
    origin = ws.headers.get("origin")
    if origin is None or origin in config.CORS_ORIGINS:  # no origin: not a browser
        return True
    host = urlsplit(f"//{ws.headers.get('host', '')}").hostname
    return urlsplit(origin).hostname == host


class Resampler:
    """Microphone audio (16-bit mono, any rate) to what Whisper needs, without gaps."""

    def __init__(self, rate: int):
        self._rate = rate
        self._resampler = av.AudioResampler(format="flt", layout="mono", rate=asr.RATE)

    def __call__(self, pcm: bytes) -> np.ndarray:
        samples = np.frombuffer(pcm, "<i2")
        frame = av.AudioFrame.from_ndarray(samples[None], format="s16", layout="mono")
        frame.sample_rate = self._rate
        parts = [out.to_ndarray().reshape(-1) for out in self._resampler.resample(frame)]
        return np.concatenate(parts) if parts else np.zeros(0, np.float32)


class Session:
    """One microphone, from "start" to "stop"."""

    def __init__(self, ws: WebSocket, rate: int):
        self._ws = ws
        self._resample = Resampler(rate)
        self._transcriber = asr.LiveTranscriber()
        self._arrivals: deque[tuple[int, float]] = deque()  # (samples so far, time it came in)
        self._received = 0
        self._stopped = False
        self._latencies: list[float] = []
        self._working = 0.0
        self._words = 0

    async def run(self) -> None:
        receiver = asyncio.create_task(self._receive())
        try:
            await self._transcribe(receiver)
            await receiver  # raises if the browser went away
            await self._ws.send_json({"type": "done", **self.summary()})
        finally:
            receiver.cancel()
            if self._latencies:
                await asyncio.to_thread(storage.save_transcript, self.summary())

    async def _receive(self) -> None:
        """Put audio in the inbox until the browser says stop."""
        try:
            while self._received < config.MAX_LIVE_S * asr.RATE:
                message = await asyncio.wait_for(self._ws.receive(), SILENT_CLIENT_S)
                if message["type"] == "websocket.disconnect":
                    raise WebSocketDisconnect(message.get("code", 1006))
                pcm = message.get("bytes")
                if pcm is None:  # any text message means stop
                    return
                if not pcm or len(pcm) % 2 or len(pcm) > config.MAX_LIVE_CHUNK_BYTES:
                    raise errors.bad_request()
                samples = self._resample(pcm)
                self._received += samples.size
                self._arrivals.append((self._received, time.perf_counter()))
                self._transcriber.feed(samples)
        except TimeoutError:
            raise WebSocketDisconnect(1001) from None
        finally:
            self._stopped = True
            self._transcriber.close()

    async def _transcribe(self, receiver: asyncio.Task) -> None:
        while True:
            stopped = self._stopped  # read first, so audio that comes in now is not missed
            update = await asyncio.to_thread(self._transcriber.step)
            if receiver.done() and receiver.exception():
                return  # nobody is there to read it
            if update:
                await self._send(update)
            elif stopped:
                return
            else:
                await asyncio.sleep(IDLE_S)

    async def _send(self, update: asr.Update) -> None:
        latency = self._latency(update.heard)
        self._working += update.seconds
        if latency is not None:
            self._latencies.append(latency)
        if update.final:
            self._words += len(update.stable.split())
        await self._ws.send_json(
            {
                "type": "final" if update.final else "partial",
                "stable": update.stable,
                "tentative": update.tentative,
                "latency_s": None if latency is None else round(latency, 3),
            }
        )

    def _latency(self, heard: int) -> float | None:
        """Age of the oldest sound that is in a transcript for the first time: the longest
        anyone waited. None when a final pass has no new audio."""
        oldest = None
        while self._arrivals and self._arrivals[0][0] <= heard:
            arrived = self._arrivals.popleft()[1]
            oldest = arrived if oldest is None else oldest
        return None if oldest is None else time.perf_counter() - oldest

    def summary(self) -> dict:
        audio = self._received / asr.RATE
        return {
            "model": asr.MODEL.split("/")[-1],
            "audio_s": round(audio, 1),
            "words": self._words,
            "updates": len(self._latencies),
            "latency_median_s": round(float(np.median(self._latencies)), 3)
            if self._latencies
            else None,
            "latency_p95_s": round(float(np.percentile(self._latencies, 95)), 3)
            if self._latencies
            else None,
            "rtf": round(self._working / audio, 3) if audio else None,
        }


async def transcribe(ws: WebSocket, gpu: asyncio.Lock) -> None:
    """Handle one WebSocket. Holds the GPU until it ends, because only one thing runs at a time."""
    if not same_site(ws):
        await ws.close(1008)
        return
    await ws.accept()
    try:
        start = await asyncio.wait_for(ws.receive_json(), SILENT_CLIENT_S)
        rate = start.get("sample_rate") if isinstance(start, dict) else None
        if not isinstance(rate, int) or rate not in SAMPLE_RATES:
            raise errors.bad_request()
        try:
            # Wait a moment: the previous recording may still be closing.
            await asyncio.wait_for(gpu.acquire(), GPU_WAIT_S)
        except TimeoutError:
            raise errors.busy() from None
        try:
            await asyncio.to_thread(asr.load)
            await ws.send_json({"type": "ready"})
            await Session(ws, rate).run()
        finally:
            gpu.release()
        await ws.close()
    except (WebSocketDisconnect, TimeoutError):
        pass  # the tab was closed
    except Exception as e:
        if not isinstance(e, errors.ApiError):
            log.exception("Live speech recognition failed")
            e = errors.transcription_failed()
        try:
            await ws.send_json({"type": "error", "error": e.body()})
            await ws.close()
        except (RuntimeError, WebSocketDisconnect):
            pass  # already gone
