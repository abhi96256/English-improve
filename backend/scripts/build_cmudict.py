"""Build a compact CMU pronouncing dictionary asset from the public CMUdict repository.

Stores the primary ARPABET pronunciation (with stress digits) for standard English
words. Used locally for syllable count, stressed syllable detection, and friendly
pronunciation respelling without relying on any paid API at runtime.
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

URL = "https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict"
OUT = Path(__file__).resolve().parents[1] / "data" / "cmudict_compact.json"
WORD_RE = re.compile(r"^[a-zA-Z'-]{1,24}$")


def main() -> None:
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as response:
        raw = response.read().decode("latin-1")

    entries: dict[str, str] = {}
    for line in raw.splitlines():
        line = line.strip()
        if not line or line.startswith(";;;"):
            continue
        parts = line.split()
        word = parts[0].lower()
        if "(" in word or not WORD_RE.match(word):
            continue
        if word in entries:
            continue
        phonemes = [p for p in parts[1:] if re.search(r"[012]", p)]
        if not phonemes:
            continue
        entries[word] = " ".join(parts[1:])

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(entries, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(entries)} entries to {OUT} ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
