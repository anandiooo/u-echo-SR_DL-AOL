"""Limits and paths. Limits come from docs/PRODUCT.md."""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).parent
sys.path.append(str(ROOT.parent))  # lets the API import the models/ folder next to it
TMP_DIR = ROOT / "tmp"
DATA_DIR = ROOT / "data"

# In Git Bash on Windows, conda points this at a file that does not exist, which breaks HTTPS.
if not os.path.exists(os.environ.get("SSL_CERT_FILE", "")):
    os.environ.pop("SSL_CERT_FILE", None)

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MIN_SAMPLE_S = 30
MAX_SAMPLE_S = 60
SAMPLE_TOLERANCE_S = 1.0  # the browser stops at 60 s, give or take a chunk
MIN_SNR_DB = 10.0
MIN_SPEECH_RMS = 0.005
MAX_TEXT_CHARS = 500

QUEUE_LIMIT = 5  # jobs waiting, not counting the running one
TTL_S = 30 * 60  # how long voices and results stay available
