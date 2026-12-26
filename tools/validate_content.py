#!/usr/bin/env python3
"""Validate seed vocabulary structure and bundled media assets."""

import re
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEED_FILE = ROOT / "seed-words.js"
APP_FILE = ROOT / "app.js"

ENTRY_RE = re.compile(
    r"\{\s*id: '([^']+)',\s*english: '((?:\\'|[^'])*)',\s*hindi: '((?:\\'|[^'])*)',\s*transliteration: '((?:\\'|[^'])*)'.*?emoji: '((?:\\'|[^'])*)'(?:,\s*image: '((?:\\'|[^'])*)')?,\s*audio: '([^']+)'\s*\}"
)
CONVERSATION_RE = re.compile(r"const CONVERSATION_IDS = \[(.*?)\];", re.S)
DEVANAGARI_RE = re.compile(r"^[\u0900-\u097F\s\u0964\u0965?!.,/()\-]+$")
COMMON_HINDI_WORDS = [
    "है",
    "और",
    "में",
    "की",
    "का",
    "के",
    "को",
    "नहीं",
    "यह",
    "वह",
    "से",
    "पर",
    "हम",
    "मैं",
    "कि",
    "भी",
    "तो",
    "ही",
    "एक",
    "जो",
    "ने",
    "हैं",
    "था",
    "क्या",
    "कर",
    "करना",
    "होना",
    "गया",
    "लिए",
    "साथ",
    "तक",
    "ये",
    "वे",
    "आप",
    "तुम",
    "बहुत",
    "सब",
    "या",
    "कोई",
    "कुछ",
    "जब",
    "अब",
    "फिर",
    "लेकिन",
    "जाना",
    "दिया",
    "हुआ",
    "अपना",
    "कहा",
    "थी",
    "हो",
    "कौन",
    "क्यों",
    "कैसे",
    "कहाँ",
    "कब",
    "इस",
    "उस",
    "लोग",
    "आदमी",
    "बात",
    "दिन",
    "समय",
    "साल",
    "घर",
    "नाम",
    "हाथ",
    "देना",
    "लेना",
    "आना",
    "कहना",
    "देखना",
    "जाता",
    "रहा",
    "सकता",
    "चाहिए",
    "अगर",
    "क्योंकि",
    "जैसे",
    "ऐसे",
    "ऐसा",
    "यहाँ",
    "वहाँ",
    "अच्छा",
    "बड़ा",
    "छोटा",
    "नया",
    "पुराना",
    "सारा",
    "दूसरा",
    "पहला",
    "बच्चा",
    "औरत",
    "पानी",
    "काम",
    "जगह",
    "तरह",
    "चीज़",
    "मन",
    "लगना",
    "रहना",
    "पाना",
    "बनाना",
    "चाहना",
    "जानना",
    "सोचना",
    "बोलना",
    "सुनना",
    "पढ़ना",
    "लिखना",
    "खाना",
    "पीना",
    "सोना",
    "चलना",
    "मिलना",
    "समझना",
    "बैठना",
    "उठना",
    "रखना",
    "माँ",
    "पिता",
    "बेटा",
    "बेटी",
    "भाई",
    "बहन",
    "दोस्त",
    "लड़का",
    "लड़की",
    "परिवार",
    "रात",
    "सुबह",
    "शाम",
]


def hindi_tokens(value):
    cleaned = re.sub(r"[!?।.]", "", value)
    return {part for part in re.split(r"[\s/]+", cleaned) if part}


def unescape_js(value):
    return value.replace("\\'", "'")


def fail(errors, message):
    errors.append(message)


def main():
    errors = []
    text = SEED_FILE.read_text(encoding="utf-8")
    entries = []
    for match in ENTRY_RE.finditer(text):
        entries.append({
            "id": match.group(1),
            "english": unescape_js(match.group(2)),
            "hindi": unescape_js(match.group(3)),
            "transliteration": unescape_js(match.group(4)),
            "emoji": unescape_js(match.group(5)),
            "image": unescape_js(match.group(6) or ""),
            "audio": match.group(7),
        })

    if len(entries) < 200:
        fail(errors, f"expected at least 200 common-word entries, found {len(entries)}")

    ids = [entry["id"] for entry in entries]
    duplicates = sorted({word_id for word_id in ids if ids.count(word_id) > 1})
    if duplicates:
        fail(errors, "duplicate ids: " + ", ".join(duplicates))

    for entry in entries:
        label = entry["id"]
        if not entry["english"].strip():
            fail(errors, f"{label}: empty English text")
        if not entry["hindi"].strip():
            fail(errors, f"{label}: empty Hindi text")
        if not entry["transliteration"].strip():
            fail(errors, f"{label}: empty transliteration")
        if entry["hindi"] != unicodedata.normalize("NFC", entry["hindi"]):
            fail(errors, f"{label}: Hindi text is not Unicode NFC")
        if not DEVANAGARI_RE.match(entry["hindi"]):
            fail(errors, f"{label}: Hindi text contains unexpected characters: {entry['hindi']}")
        for field in ("image", "audio"):
            relative = entry[field]
            if not relative:
                if field == "audio":
                    fail(errors, f"{label}: missing audio path")
                continue
            path = ROOT / relative
            if not path.exists():
                fail(errors, f"{label}: missing {field} file {relative}")
            elif path.stat().st_size == 0:
                fail(errors, f"{label}: empty {field} file {relative}")

    covered_hindi = set()
    for entry in entries:
        covered_hindi.update(hindi_tokens(entry["hindi"]))
    missing_common = [word for word in COMMON_HINDI_WORDS if word not in covered_hindi]
    if missing_common:
        fail(errors, "missing high-frequency Hindi coverage: " + ", ".join(missing_common[:30]))

    app_text = APP_FILE.read_text(encoding="utf-8")
    conversation_match = CONVERSATION_RE.search(app_text)
    if not conversation_match:
        fail(errors, "could not find CONVERSATION_IDS in app.js")
    else:
        conversation_ids = re.findall(r"'([^']+)'", conversation_match.group(1))
        known = set(ids)
        missing_conversation = [word_id for word_id in conversation_ids if word_id not in known]
        if missing_conversation:
            fail(errors, "conversation ids missing from seeds: " + ", ".join(missing_conversation))

    audio_files = sorted((ROOT / "assets" / "audio").glob("*.mp3"))
    referenced_audio = {entry["audio"] for entry in entries}
    legacy_manifest = ROOT / "tools" / "legacy_audio_files.txt"
    legacy_audio = set(legacy_manifest.read_text(encoding="utf-8").splitlines()) if legacy_manifest.exists() else set()
    orphaned = [
        str(path.relative_to(ROOT))
        for path in audio_files
        if str(path.relative_to(ROOT)) not in referenced_audio and str(path.relative_to(ROOT)) not in legacy_audio
    ]
    if orphaned:
        fail(errors, "orphaned audio files: " + ", ".join(orphaned[:20]))

    probe_failures = []
    for entry in entries:
        path = ROOT / entry["audio"]
        if not path.exists():
            continue
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if result.returncode != 0:
            probe_failures.append(entry["id"])
            continue
        try:
            duration = float(result.stdout.strip())
        except ValueError:
            probe_failures.append(entry["id"])
            continue
        if duration < 0.25 or duration > 12:
            fail(errors, f"{entry['id']}: suspicious audio duration {duration:.2f}s")
    if probe_failures:
        fail(errors, "invalid MP3 files: " + ", ".join(probe_failures[:20]))

    if errors:
        print("Content validation failed:", file=sys.stderr)
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1

    print(f"Content validation passed: {len(entries)} words, {len(audio_files)} audio files, {len(conversation_ids)} conversation phrases.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
