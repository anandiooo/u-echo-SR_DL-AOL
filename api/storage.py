"""Temporary audio on disk, and the permanent record of jobs (metrics and ratings only)."""

import csv
import logging
import sqlite3
import threading
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from config import DATA_DIR, TMP_DIR

log = logging.getLogger("echo")

DB = DATA_DIR / "jobs.sqlite3"
CSV = DATA_DIR / "jobs.csv"
TRANSCRIPTS_CSV = DATA_DIR / "transcripts.csv"
COLUMNS = [
    "timestamp",
    "model",
    "sample_duration_s",
    "noise_db",
    "secs",
    "mcd",
    "rtf",
    "seconds_total",
    "rating",
]
_lock = threading.Lock()


def init() -> None:
    DATA_DIR.mkdir(exist_ok=True)
    TMP_DIR.mkdir(exist_ok=True)
    # Voices live in memory, so audio from an earlier run can never be used again.
    for old in TMP_DIR.glob("*.wav"):
        old.unlink(missing_ok=True)
    with closing(sqlite3.connect(DB)) as db, db:
        db.execute(
            """CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY, timestamp TEXT NOT NULL, model TEXT NOT NULL,
                sample_duration_s REAL, noise_db INTEGER, secs REAL, mcd REAL, rtf REAL,
                seconds_total REAL, rating INTEGER)"""
        )
        # Databases from before 2026-12-13 have no MCD.
        if "mcd" not in [column[1] for column in db.execute("PRAGMA table_info(jobs)")]:
            db.execute("ALTER TABLE jobs ADD COLUMN mcd REAL")


def sample_path(voice_id: str) -> Path:
    return TMP_DIR / f"sample-{voice_id}.wav"


def result_path(job_id: str) -> Path:
    """Where the audio is written. The finished file gets a clearer name, see Job.tmp_name."""
    return TMP_DIR / f"result-{job_id}.wav"


def save_job(job_id: str, row: dict) -> None:
    names = ["id", *COLUMNS]
    with _lock, closing(sqlite3.connect(DB)) as db:
        with db:
            db.execute(
                f"INSERT INTO jobs ({', '.join(names)}) VALUES ({', '.join('?' * len(names))})",
                [job_id, *(row.get(c) for c in COLUMNS)],
            )
        _export(db)


def save_rating(job_id: str, rating: int) -> None:
    with _lock, closing(sqlite3.connect(DB)) as db:
        with db:
            db.execute("UPDATE jobs SET rating = ? WHERE id = ?", (rating, job_id))
        _export(db)


def save_transcript(summary: dict) -> None:
    """Add one listened-to recording to the log: how long and how fast, never the words."""
    row = {"timestamp": datetime.now(UTC).isoformat(timespec="seconds"), **summary}
    with _lock:
        new = not TRANSCRIPTS_CSV.exists()
        try:
            with TRANSCRIPTS_CSV.open("a", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(f, row)
                if new:
                    writer.writeheader()
                writer.writerow(row)
        except PermissionError:
            log.warning("%s is open in another program, lost one row", TRANSCRIPTS_CSV)


def _export(db: sqlite3.Connection) -> None:
    """Rewrite the CSV, because ratings arrive after the job's row was written."""
    rows = db.execute(f"SELECT {', '.join(COLUMNS)} FROM jobs ORDER BY timestamp").fetchall()
    try:
        with CSV.open("w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(COLUMNS)
            writer.writerows(rows)
    except PermissionError:
        # Excel locks open files on Windows. SQLite has the data; the next job rewrites this.
        log.warning("%s is open in another program, skipped this update", CSV)
