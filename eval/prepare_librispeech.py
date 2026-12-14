"""Pick test clips from LibriSpeech test-clean: 3 per speaker, 40 speakers.

Download all/test.clean/0000.parquet (350 MB) from the Hugging Face dataset
openslr/librispeech_asr, then:  python eval/prepare_librispeech.py <that file>
"""

import io
import random
import sys
from collections import defaultdict
from pathlib import Path

import pyarrow.parquet as pq
import soundfile as sf

OUT = Path(__file__).parent.parent / "data" / "asr-test"
PER_SPEAKER = 3
SECONDS = (4, 20)  # the length of one or a few spoken sentences
SEED = 42

rows = defaultdict(list)
for row in pq.read_table(sys.argv[1]).to_pylist():
    info = sf.info(io.BytesIO(row["audio"]["bytes"]))
    if SECONDS[0] <= info.duration <= SECONDS[1]:
        rows[row["speaker_id"]].append(row)

OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(SEED)
for speaker in sorted(rows):
    for row in rng.sample(sorted(rows[speaker], key=lambda r: r["id"]), PER_SPEAKER):
        (OUT / f"{row['id']}.flac").write_bytes(row["audio"]["bytes"])
        (OUT / f"{row['id']}.txt").write_text(row["text"], encoding="utf-8")
print(len(rows), "speakers,", len(list(OUT.glob("*.flac"))), "clips in", OUT)
