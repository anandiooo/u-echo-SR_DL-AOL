"""Audio in and out: decoding uploads, checking quality, mixing noise, writing WAV and MP3."""

import io
import struct
import wave

import av
import numpy as np

import config
import errors

MP3_BIT_RATE = 128_000


def decode(data: bytes, sample_rate: int) -> np.ndarray:
    """Decode any supported format to mono float32 at `sample_rate`."""
    limit = int((config.MAX_SAMPLE_S + config.SAMPLE_TOLERANCE_S) * sample_rate)
    chunks: list[np.ndarray] = []
    total = 0
    try:
        with av.open(io.BytesIO(data)) as container:
            resampler = av.AudioResampler(format="flt", layout="mono", rate=sample_rate)
            for frame in container.decode(audio=0):
                for out in resampler.resample(frame):
                    chunks.append(out.to_ndarray().reshape(-1))
                    total += chunks[-1].size
                # Stop early: a small compressed file can hold hours of audio.
                if total > limit:
                    raise errors.too_long(config.MAX_SAMPLE_S)
            for out in resampler.resample(None):
                chunks.append(out.to_ndarray().reshape(-1))
    except (av.FFmpegError, IndexError, ValueError) as e:
        raise errors.bad_file() from e
    if not chunks:
        raise errors.bad_file()
    return np.concatenate(chunks).astype(np.float32)


def check_quality(wav: np.ndarray, sample_rate: int) -> float:
    """Raise if the sample is unusable, otherwise return its duration in seconds."""
    duration = wav.size / sample_rate
    if duration < config.MIN_SAMPLE_S:
        raise errors.too_short(duration, config.MIN_SAMPLE_S)
    size = int(sample_rate * 0.03)
    frames = wav[: wav.size // size * size].reshape(-1, size)
    rms = np.sqrt(np.mean(frames**2, axis=1))
    # Simple SNR estimate: loud frames are speech, the quietest are the room.
    speech = float(np.percentile(rms, 90))
    noise = float(np.percentile(rms, 10))
    snr_db = 20 * np.log10(speech / max(noise, 1e-6)) if speech > 0 else 0.0
    if speech < config.MIN_SPEECH_RMS or snr_db < config.MIN_SNR_DB:
        raise errors.too_noisy()
    return duration


def add_noise(wav: np.ndarray, snr_db: int) -> np.ndarray:
    """Mix in white noise at the given signal-to-noise ratio. Seeded, so tests repeat."""
    noise = np.random.default_rng(0).standard_normal(wav.size).astype(np.float32)
    power = float(np.mean(wav**2)) / 10 ** (snr_db / 10)
    return (wav + noise * np.sqrt(power)).astype(np.float32)


def write_wav(path, wav: np.ndarray, sample_rate: int) -> None:
    pcm = (np.clip(wav, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(sample_rate)
        f.writeframes(pcm.tobytes())


def to_mp3(path, info: dict[str, str]) -> bytes:
    """Convert a WAV file to MP3 at the same sample rate. Takes the same details as add_info."""
    names = {"INAM": "title", "IART": "artist", "ICRD": "date", "ICMT": "comment"}
    out = io.BytesIO()
    with av.open(str(path)) as source, av.open(out, "w", format="mp3") as target:
        target.metadata.update({names[k]: v for k, v in info.items() if k in names})
        stream = target.add_stream("libmp3lame", rate=source.streams.audio[0].rate, layout="mono")
        stream.bit_rate = MP3_BIT_RATE
        for frame in source.decode(audio=0):
            target.mux(stream.encode(frame))
        target.mux(stream.encode(None))
    return out.getvalue()


def add_info(path, info: dict[str, str]) -> None:
    """Add details such as title and comment to a WAV file. Keys are RIFF INFO ids, like INAM."""
    body = b"INFO"
    for key, value in info.items():
        data = value.encode("ascii", "replace") + b"\0"
        body += key.encode() + struct.pack("<I", len(data)) + data + b"\0" * (len(data) % 2)
    with open(path, "r+b") as f:
        # At the end, after the sound, so simple players that skip the details still work.
        f.seek(0, io.SEEK_END)
        f.write(b"\0" * (f.tell() % 2) + b"LIST" + struct.pack("<I", len(body)) + body)
        size = f.tell()
        f.seek(4)
        f.write(struct.pack("<I", size - 8))
