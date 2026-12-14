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

# Written by prepare_offline.py once every model has run without internet. From then on, use the
# downloaded files without asking Hugging Face for updates. Set HF_HUB_OFFLINE=0 to undo this.
# This must happen before anything imports huggingface_hub, which reads the setting only once.
OFFLINE_READY = ROOT.parent / "models" / "pretrained" / "offline-ready"
if OFFLINE_READY.exists():
    os.environ.setdefault("HF_HUB_OFFLINE", "1")

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")

MAX_UPLOAD_BYTES = 20 * 1024 * 1024
# Also in web/src/lib/sample.ts. Why 20 s: docs/MODEL_INTEGRATION.md, "Sample length".
MIN_SAMPLE_S = 20
MAX_SAMPLE_S = 30
SAMPLE_TOLERANCE_S = 1.0  # the browser stops at the limit, give or take a chunk
MIN_SNR_DB = 10.0
MIN_SPEECH_RMS = 0.005
MAX_TEXT_CHARS = 500

QUEUE_LIMIT = 5  # jobs waiting, not counting the running one
MAX_LIVE_S = MAX_SAMPLE_S + 5  # listening along holds the GPU, so it ends with the recording
MAX_LIVE_CHUNK_BYTES = 256 * 1024  # the browser sends about 10 KB at a time
TTL_S = 30 * 60  # how long voices and results stay available
