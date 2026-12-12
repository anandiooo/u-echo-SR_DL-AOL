"""In-process queue with a single worker: one GPU, one job at a time."""

import asyncio
import logging
import time
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime

import config
import errors
import pipeline
import storage
from models import registry

log = logging.getLogger("echo")


class Cancelled(Exception):
    pass


@dataclass
class Job:
    voice: pipeline.Voice
    text: str
    model: str
    noise: int
    id: str = field(default_factory=lambda: uuid.uuid4().hex)
    status: str = "queued"  # queued | running | done | error | cancelled
    is_stub: bool = False
    progress: float = 0.0
    stages: list[tuple[str, float]] = field(default_factory=list)  # (name, start time)
    ended: float | None = None
    metrics: pipeline.Metrics | None = None
    error: errors.ApiError | None = None
    cancel_requested: bool = False

    @property
    def active(self) -> bool:
        return self.status in ("queued", "running")

    # Called from the worker thread. Raising here is how a running job gets cancelled.
    def on_progress(self, value: float) -> None:
        if self.cancel_requested:
            raise Cancelled
        self.progress = value

    def on_stage(self, name: str, progress: float) -> None:
        self.on_progress(progress)
        self.stages.append((name, time.perf_counter()))

    def view(self) -> dict:
        stages = list(self.stages)
        ends = [start for _, start in stages[1:]] + [self.ended or time.perf_counter()]
        ends = ends[: len(stages)]  # no stages yet while the model loads
        return {
            "status": self.status,
            "model": self.model,
            "add_noise": self.noise,
            "is_stub": self.is_stub,
            "stage": stages[-1][0] if stages and self.status == "running" else None,
            "stages": [
                {"name": name, "seconds": round(end - start, 2)}
                for (name, start), end in zip(stages, ends, strict=True)
            ],
            "progress": round(self.progress, 3),
            "audio_url": f"/audio/{self.id}" if self.status == "done" else None,
            "metrics": vars(self.metrics) if self.metrics else None,
            "error": self.error.body() if self.error else None,
        }


class JobQueue:
    def __init__(self) -> None:
        self.voices: dict[str, pipeline.Voice] = {}
        self.jobs: dict[str, Job] = {}
        self._queue: asyncio.Queue[Job] = asyncio.Queue()

    @property
    def waiting(self) -> int:
        return sum(job.status == "queued" for job in self.jobs.values())

    def add_voice(self, voice: pipeline.Voice) -> None:
        self.voices[voice.id] = voice

    def submit(self, voice_id: str, text: str, model: str, noise: int) -> Job:
        voice = self.voices.get(voice_id)
        if voice is None or not voice.can_run(model, noise):
            raise errors.voice_expired()
        if self.waiting >= config.QUEUE_LIMIT:
            raise errors.busy()
        job = Job(voice, text, model, noise)
        self.jobs[job.id] = job
        self._queue.put_nowait(job)
        return job

    def get(self, job_id: str) -> Job:
        if job := self.jobs.get(job_id):
            return job
        raise errors.job_not_found()

    def cancel(self, job_id: str) -> None:
        job = self.get(job_id)
        if not job.active:
            return
        job.cancel_requested = True
        if job.status == "queued":
            self._finish(job, "cancelled")

    async def work(self) -> None:
        while True:
            job = await self._queue.get()
            if job.status == "queued":
                await self._run(job)

    async def _run(self, job: Job) -> None:
        job.status = "running"
        try:
            job.metrics = await asyncio.to_thread(self._generate, job)
            if job.cancel_requested:
                raise Cancelled
            await asyncio.to_thread(storage.save_job, job.id, self._row(job))
            job.progress = 1.0
            self._finish(job, "done")
        except Cancelled:
            storage.result_path(job.id).unlink(missing_ok=True)
            self._finish(job, "cancelled")
        except Exception:
            log.exception("Job %s failed", job.id)
            storage.result_path(job.id).unlink(missing_ok=True)
            job.error = errors.generation_failed()
            self._finish(job, "error")

    @staticmethod
    def _generate(job: Job) -> pipeline.Metrics:
        job.is_stub = registry.get(job.model).is_stub
        return pipeline.run(
            job.id, job.voice, job.text, job.model, job.noise, job.on_stage, job.on_progress
        )

    def _finish(self, job: Job, status: str) -> None:
        job.ended = time.perf_counter()
        job.status = status
        job.text = ""
        # Privacy: the recording goes as soon as no queued job needs it.
        if not any(j.active and j.voice is job.voice for j in self.jobs.values()):
            storage.sample_path(job.voice.id).unlink(missing_ok=True)

    @staticmethod
    def _row(job: Job) -> dict:
        return {
            "timestamp": datetime.now(UTC).isoformat(timespec="seconds"),
            # Marked, so placeholder runs can never be mistaken for results.
            "model": f"placeholder:{job.model}" if job.is_stub else job.model,
            "sample_duration_s": round(job.voice.duration_s, 2),
            "noise_db": job.noise or None,
            **vars(job.metrics),
        }

    async def clean_up(self) -> None:
        """Forget voices and results after config.TTL_S."""
        while True:
            await asyncio.sleep(60)
            for job in list(self.jobs.values()):
                if job.ended and time.perf_counter() - job.ended > config.TTL_S:
                    storage.result_path(job.id).unlink(missing_ok=True)
                    del self.jobs[job.id]
            in_use = {job.voice.id for job in self.jobs.values() if job.active}
            for voice in list(self.voices.values()):
                old = time.monotonic() - voice.created > config.TTL_S
                if old and voice.id not in in_use:
                    storage.sample_path(voice.id).unlink(missing_ok=True)
                    del self.voices[voice.id]
