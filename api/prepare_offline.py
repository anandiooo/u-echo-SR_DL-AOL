"""Get echo ready to work without internet. Run once while online, from the project folder:

    python api/prepare_offline.py

1. Downloads everything the models need, by loading each one and letting it speak.
2. Does it again in a new process that cannot reach the internet, to prove nothing is missing.

Only then does the API switch to offline mode (see config.py). Run it again after adding a model.
"""

import os
import socket
import subprocess
import sys

import config

DOWNLOAD, CHECK = "--download", "--check"  # the two runs, each in its own process
LOCAL = {None, "", "localhost", "127.0.0.1", "::1"}
TEXT = "This sentence was made without internet."


def cut_connection() -> None:
    """Make every connection to another computer fail in this process, as if Wi-Fi was off."""
    connect, lookup = socket.socket.connect, socket.getaddrinfo

    def local_connect(self, address):
        if isinstance(address, tuple) and address[0] not in LOCAL:
            raise OSError(f"No internet: {address[0]}")
        return connect(self, address)

    def local_lookup(host, *args, **kwargs):
        name = host.decode() if isinstance(host, bytes) else host
        if name not in LOCAL:
            raise socket.gaierror(f"No internet: {name}")
        return lookup(host, *args, **kwargs)

    socket.socket.connect = local_connect
    socket.getaddrinfo = local_lookup


def missing_weights(model_id: str) -> bool:
    """Our own weights are not online: the team shares them by hand."""
    folder = config.ROOT.parent / "models" / model_id
    return model_id.startswith("echo-") and not (folder / "final.pt").exists()


def run_all() -> bool:
    """Run the speech recognition and every model the way the app does. True if all of them work."""
    import numpy as np

    from models import asr, registry

    def speak(model_id: str) -> None:
        model = registry.get(model_id)
        # Noise instead of a voice: this checks that the model runs, not how it sounds.
        sample = np.random.default_rng(0).normal(0, 0.05, 30 * model.sample_rate)
        embedding = model.embed(sample.astype(np.float32))
        model.voiceprint(model.vocode(model.generate_mel(TEXT, embedding, lambda _: None)))

    steps = {"Speech recognition": asr.load}
    for entry in registry.ENTRIES.values():
        if missing_weights(entry.id):
            print(f"  skipped  {entry.label}: no weights in models/{entry.id}/", flush=True)
        else:
            steps[entry.label] = lambda model_id=entry.id: speak(model_id)

    works = True
    for name, step in steps.items():
        try:
            step()
            print(f"  ok       {name}", flush=True)
        except Exception as e:
            works = False
            print(f"  FAILED   {name}: {type(e).__name__}: {e}", flush=True)
    return works


def run_again(*args: str, offline: bool) -> bool:
    """A new process, because the libraries read HF_HUB_OFFLINE only when they start."""
    env = {**os.environ, "HF_HUB_OFFLINE": "1" if offline else "0"}
    return subprocess.run([sys.executable, __file__, *args], env=env).returncode == 0


def main() -> None:
    config.OFFLINE_READY.unlink(missing_ok=True)
    print("1/2  Downloading and trying every model. The first time takes a while.", flush=True)
    if not run_again(DOWNLOAD, offline=False):
        sys.exit("Not ready: fix the problem above, check your internet, and run this again.")
    print("2/2  The same again without internet.", flush=True)
    if not run_again(CHECK, offline=True):
        sys.exit("Not ready: something above still needs internet.")
    config.OFFLINE_READY.parent.mkdir(parents=True, exist_ok=True)
    config.OFFLINE_READY.write_text("Written by api/prepare_offline.py\n", encoding="utf-8")
    print("Ready. Restart the API, and echo works without internet.")


if __name__ == "__main__":
    if CHECK in sys.argv:
        cut_connection()
    if DOWNLOAD in sys.argv or CHECK in sys.argv:
        sys.exit(0 if run_all() else 1)
    main()
