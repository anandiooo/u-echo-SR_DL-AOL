"""echo API. The contract is in docs/ARCHITECTURE.md."""

import asyncio
import uuid
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import FastAPI, File, Request, UploadFile, WebSocket
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel

import audio
import config
import errors
import live
import storage
from jobs import JobQueue
from models import registry
from pipeline import Voice

ENROLL_RATE = 22050

queue = JobQueue()


@asynccontextmanager
async def lifespan(_: FastAPI):
    storage.init()
    tasks = [asyncio.create_task(queue.work()), asyncio.create_task(queue.clean_up())]
    yield
    for task in tasks:
        task.cancel()


app = FastAPI(title="echo", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(errors.ApiError)
async def api_error(_: Request, error: errors.ApiError) -> JSONResponse:
    return JSONResponse({"error": error.body()}, status_code=error.status)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, _: RequestValidationError) -> JSONResponse:
    return await api_error(request, errors.bad_request())


class GenerateRequest(BaseModel):
    voice_id: str
    text: str
    model: str
    add_noise: Literal[0, 10, 20] = 0


class RatingRequest(BaseModel):
    rating: Literal[1, 2, 3]


@app.post("/enroll")
async def enroll(audio_file: Annotated[UploadFile, File(alias="audio")]) -> dict:
    data = await audio_file.read(config.MAX_UPLOAD_BYTES + 1)
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise errors.bad_file()

    voice_id = uuid.uuid4().hex

    def process() -> float:
        wav = audio.decode(data, ENROLL_RATE)
        duration = audio.check_quality(wav, ENROLL_RATE)
        audio.write_wav(storage.sample_path(voice_id), wav, ENROLL_RATE)
        return duration

    duration = await asyncio.to_thread(process)
    queue.add_voice(Voice(voice_id, duration))
    return {"voice_id": voice_id, "duration_s": round(duration, 2), "quality": {"ok": True}}


@app.post("/generate")
async def generate(body: GenerateRequest) -> dict:
    text = body.text.strip()
    if not text:
        raise errors.empty_text()
    if len(text) > config.MAX_TEXT_CHARS:
        raise errors.text_too_long(len(text), config.MAX_TEXT_CHARS)
    if body.model not in registry.ENTRIES:
        raise errors.bad_request()
    return {"job_id": queue.submit(body.voice_id, text, body.model, body.add_noise).id}


@app.get("/jobs/{job_id}")
async def job_status(job_id: str) -> dict:
    return queue.get(job_id).view()


@app.delete("/jobs/{job_id}")
async def cancel_job(job_id: str) -> dict:
    queue.cancel(job_id)
    return {"ok": True}


@app.post("/jobs/{job_id}/rating")
async def rate_job(job_id: str, body: RatingRequest) -> dict:
    if queue.get(job_id).status != "done":
        raise errors.bad_request()
    await asyncio.to_thread(storage.save_rating, job_id, body.rating)
    return {"ok": True}


@app.get("/audio/{job_id}")
async def get_audio(
    job_id: str, download: bool = False, format: Literal["wav", "mp3"] = "wav"
) -> Response:
    job = queue.get(job_id)
    if job.status != "done":
        raise errors.job_not_found()
    if format == "mp3":
        mp3 = await asyncio.to_thread(audio.to_mp3, job.path, job.wav_info())
        name = job.filename.removesuffix(".wav") + ".mp3"
        headers = {"Content-Disposition": f'attachment; filename="{name}"'} if download else None
        return Response(mp3, media_type="audio/mpeg", headers=headers)
    return FileResponse(
        job.path,
        media_type="audio/wav",
        filename=job.filename if download else None,
    )


@app.websocket("/transcribe")
async def transcribe(ws: WebSocket) -> None:
    await live.transcribe(ws, queue.gpu)


@app.get("/models")
async def models() -> list[dict]:
    return [
        {"id": e.id, "label": e.label, "checkpoint": e.checkpoint, "is_default": e.is_default}
        for e in registry.ENTRIES.values()
    ]


@app.get("/health")
async def health() -> dict:
    return {
        **registry.device_info(),
        "models_loaded": registry.loaded(),
        "queue_length": queue.waiting,
    }
