#!/usr/bin/env python3
"""Generate missing Hindi MP3s for seed-words.js with edge-tts."""

import argparse
import asyncio
import re
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
SEED_FILE = ROOT / "seed-words.js"
VOICE = "hi-IN-SwaraNeural"
RATE = "-10%"

ENTRY_RE = re.compile(
    r"\{\s*id: '([^']+)',\s*english: '((?:\\'|[^'])*)',\s*hindi: '((?:\\'|[^'])*)',\s*transliteration: '((?:\\'|[^'])*)'.*?audio: '([^']+)'\s*\}"
)


def unescape_js(value):
    return value.replace("\\'", "'")


def load_entries():
    entries = []
    for match in ENTRY_RE.finditer(SEED_FILE.read_text(encoding="utf-8")):
        entries.append({
            "id": match.group(1),
            "hindi": unescape_js(match.group(3)),
            "audio": match.group(5),
        })
    return entries


def speech_text(hindi):
    return hindi.replace(" / ", " या ")


async def generate_one(entry, semaphore, force=False):
    output = ROOT / entry["audio"]
    if output.exists() and not force:
        return entry["id"], "exists"
    output.parent.mkdir(parents=True, exist_ok=True)
    temp = output.with_suffix(output.suffix + ".tmp")
    async with semaphore:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(
                    speech_text(entry["hindi"]), voice=VOICE, rate=RATE
                ).save(str(temp))
                if temp.stat().st_size < 500:
                    raise RuntimeError("generated audio is unexpectedly small")
                temp.replace(output)
                return entry["id"], "generated"
            except Exception:
                if temp.exists():
                    temp.unlink()
                if attempt == 2:
                    return entry["id"], "failed"
                await asyncio.sleep(1 + attempt)
    return entry["id"], "failed"


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true", help="regenerate every seed audio file")
    parser.add_argument("--ids", nargs="*", default=[], help="only generate these seed ids")
    parser.add_argument("--jobs", type=int, default=6)
    args = parser.parse_args()

    entries = load_entries()
    if args.ids:
        wanted = set(args.ids)
        entries = [entry for entry in entries if entry["id"] in wanted]
    elif not args.all:
        entries = [entry for entry in entries if not (ROOT / entry["audio"]).exists()]

    if not entries:
        print("No audio files needed.")
        return 0

    semaphore = asyncio.Semaphore(max(1, args.jobs))
    results = await asyncio.gather(*(generate_one(entry, semaphore, force=args.all or bool(args.ids)) for entry in entries))
    failed = [word_id for word_id, status in results if status == "failed"]
    generated = sum(status == "generated" for _, status in results)
    print(f"Generated {generated}; skipped {sum(status == 'exists' for _, status in results)}; failed {len(failed)}")
    if failed:
        print("Failed ids: " + ", ".join(failed), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
