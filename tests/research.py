"""Exercise the actual fitting, calibration and export code on an isolated toy corpus."""

from pathlib import Path
import json
import shutil
import subprocess
import sys
import tempfile

import pandas as pd
from fnd.splits import partition, unique_articles

base = Path(__file__).resolve().parents[1]
doc = " ".join(f"item{i}" for i in range(200))
assert list(unique_articles([doc, doc.upper(), doc + " final", "another story"])) == [
    True,
    False,
    False,
    True,
]
assert list(unique_articles([doc, "summer festival"], [doc])) == [False, True]
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for folder in ["src", "scripts", "tests"]:
        shutil.copytree(base / folder, root / folder)
    for folder in ["data", "reports", "web/assets/js"]:
        (root / folder).mkdir(parents=True, exist_ok=True)
    shutil.copy(base / "web/assets/js/model.js", root / "web/assets/js/model.js")
    docs = []
    for i in range(600):
        label = i % 2
        topic = (i // 2) % 3
        kind = "council reported a plan." if label == 0 else "shocking story exposed!"
        text = f"{['town', 'club', 'bank'][topic]} {kind} {['spring', 'summer', 'winter', 'fall'][i % 4]} news story {i}."
        docs.append(dict(raw=text, clean=text, y=label, topic=topic))
    data = partition(pd.DataFrame(docs), 42)
    assert set(data.split) == {"train", "validation", "cal", "test"}
    data.to_parquet(root / "data/processed.parquet")
    data[["topic"]].to_parquet(root / "data/topics.parquet")
    (root / "reports/source_topic.json").write_text(
        json.dumps(dict(topics=[dict(topic=i, top_words=["topic"]) for i in range(3)]))
    )
    for script in ["03_train_compare.py", "05_calibrate_export.py"]:
        subprocess.run(
            [sys.executable, str(root / "scripts" / script)], check=True, cwd=root
        )
    subprocess.run(["node", "tests/parity.mjs"], cwd=root, check=True)
