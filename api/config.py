"""Limits and paths. Limits come from docs/PRODUCT.md."""

import os
from pathlib import Path

ROOT = Path(__file__).parent
TMP_DIR = ROOT / "tmp"
DATA_DIR = ROOT / "data"

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MIN_SAMPLE_S = 10
MAX_SAMPLE_S = 30
SAMPLE_TOLERANCE_S = 1.0  # the browser stops at 30 s, give or take a chunk
MIN_SNR_DB = 10.0
MIN_SPEECH_RMS = 0.005
MAX_TEXT_CHARS = 500

QUEUE_LIMIT = 5  # jobs waiting, not counting the running one
TTL_S = 30 * 60  # how long voices and results stay available
