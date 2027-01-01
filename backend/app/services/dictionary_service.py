from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

from ..database import db_session
from .phonetics import analyze_pronunciation


def normalize_word(raw_word: str) -> str:
    # Strip surrounding punctuation, smart quotes, possessives
    cleaned = raw_word.strip().lower()
    cleaned = cleaned.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    cleaned = re.sub(r"^[^a-z]+|[^a-z]+$", "", cleaned)
    if cleaned.endswith("'s") or cleaned.endswith("'d") or cleaned.endswith("'t"):
        if cleaned.endswith("'s"):
            cleaned = cleaned[:-2]
    cleaned = re.sub(r"[^a-z'-]", "", cleaned)
    return cleaned.strip("'-")


def _candidate_lemmas(word: str) -> List[str]:
    candidates = [word]
    if len(word) > 4 and word.endswith("ies"):
        candidates.append(word[:-3] + "y")
    if len(word) > 4 and word.endswith("ied"):
        candidates.append(word[:-3] + "y")
    if len(word) > 3 and word.endswith("es"):
        candidates.append(word[:-2])
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        candidates.append(word[:-1])
    if len(word) > 4 and word.endswith("ed"):
        candidates.append(word[:-2])
        candidates.append(word[:-1])
    if len(word) > 5 and word.endswith("ing"):
        candidates.append(word[:-3])
        candidates.append(word[:-3] + "e")
    if len(word) > 4 and word.endswith("ly"):
        candidates.append(word[:-2])
    # Deduplicate preserving order
    seen = set()
    out = []
    for c in candidates:
        if c and c not in seen:
            seen.add(c)
            out.append(c)
    return out


async def _fetch_hindi_meaning(client: httpx.AsyncClient, text: str) -> str:
    # 1. Google dict-chrome-ex endpoint (most reliable, rarely rate-limited)
    try:
        resp = await client.get(
            "https://clients5.google.com/translate_a/t",
            params={"client": "dict-chrome-ex", "sl": "en", "tl": "hi", "q": text},
            timeout=6.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            if isinstance(data, list) and data:
                first = data[0]
                if isinstance(first, str) and first.strip().lower() != text.lower():
                    return first.strip()
                if isinstance(first, list) and first and isinstance(first[0], str):
                    if first[0].strip().lower() != text.lower():
                        return first[0].strip()
    except Exception:
        pass

    # 2. MyMemory API with contact email (50,000 chars/day quota, works reliably on cloud IPs)
    try:
        resp = await client.get(
            "https://api.mymemory.translated.net/get",
            params={"q": text, "langpair": "en|hi", "de": "fluentpage.app@gmail.com"},
            timeout=6.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            if not data.get("quotaFinished"):
                translated = data.get("responseData", {}).get("translatedText", "")
                if translated and translated.lower() != text.lower() and "MYMEMORY WARNING" not in translated.upper():
                    return translated.strip()
    except Exception:
        pass

    # 3. Google Translate gtx endpoint
    try:
        resp = await client.get(
            "https://translate.googleapis.com/translate_a/single",
            params={"client": "gtx", "sl": "en", "tl": "hi", "dt": "t", "q": text},
            timeout=6.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            if isinstance(data, list) and data and isinstance(data[0], list):
                translated = "".join(seg[0] for seg in data[0] if isinstance(seg, list) and seg[0])
                if translated and translated.lower() != text.lower():
                    return translated.strip()
    except Exception:
        pass

    return ""


async def _fetch_dictionary_api(client: httpx.AsyncClient, word: str) -> Optional[Dict[str, Any]]:
    for lemma in _candidate_lemmas(word):
        try:
            resp = await client.get(
                f"https://api.dictionaryapi.dev/api/v2/entries/en/{lemma}",
                timeout=6.0,
            )
            if resp.status_code == 200:
                payload = resp.json()
                if isinstance(payload, list) and payload:
                    return payload[0]
        except Exception:
            continue
    return None


def _build_examples(word: str, part_of_speech: str, api_examples: List[str], context_sentence: str = "") -> List[str]:
    examples = [ex.strip() for ex in api_examples if ex and ex.strip()]
    if not examples and context_sentence and word.lower() in context_sentence.lower():
        examples.append(context_sentence.strip())
    if len(examples) == 0:
        if part_of_speech == "verb":
            examples.append(f"I try to {word} clearly every single day.")
            examples.append(f"She showed me how to {word} with confidence.")
        elif part_of_speech == "adjective":
            examples.append(f"We saw a very {word} view on our morning walk.")
            examples.append(f"That was a truly {word} moment for everyone.")
        else:
            examples.append(f"We walked along the {word} and enjoyed the fresh air." if word in {"riverbank", "bank", "shore", "beach", "road", "path"} else f"I learned how to use {word} in a real conversation today.")
            examples.append(f"She spoke about the {word} during our morning walk.")
    elif len(examples) == 1:
        if part_of_speech == "verb":
            examples.append(f"He decided to {word} before starting his work.")
        elif part_of_speech == "adjective":
            examples.append(f"It feels so {word} when you practice every day.")
        else:
            examples.append(f"They noticed the {word} right away.")
    return examples[:2]


async def lookup_word(raw_word: str, context_sentence: str = "") -> Dict[str, Any]:
    normalized = normalize_word(raw_word)
    if not normalized:
        raise ValueError("Please select a valid English word.")

    # Check SQLite cache (refresh if old cache missed Hindi meaning or Hindi examples)
    with db_session() as conn:
        row = conn.execute(
            "SELECT payload_json FROM dictionary_cache WHERE word = ?",
            (normalized,),
        ).fetchone()
        if row:
            cached = json.loads(row["payload_json"])
            if cached.get("hindi_meaning") and cached.get("hindi_meaning") != "अर्थ उपलब्ध नहीं है" and "examples_hindi" in cached:
                cached["cached"] = True
                return cached

    phonetics_info = analyze_pronunciation(normalized)

    async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}) as client:
        api_entry = await _fetch_dictionary_api(client, normalized)
        hindi_meaning = await _fetch_hindi_meaning(client, normalized)

    ipa_us = ""
    ipa_uk = ""
    audio_us = ""
    audio_uk = ""
    meanings_out: List[Dict[str, Any]] = []
    all_synonyms: List[str] = []
    all_antonyms: List[str] = []
    collected_examples: List[str] = []

    if api_entry:
        for ph in api_entry.get("phonetics", []):
            text = (ph.get("text") or "").strip()
            audio = (ph.get("audio") or "").strip()
            if "-us." in audio.lower() or "us" in audio.lower():
                if not audio_us and audio:
                    audio_us = audio
                if not ipa_us and text:
                    ipa_us = text
            elif "-uk." in audio.lower() or "uk" in audio.lower():
                if not audio_uk and audio:
                    audio_uk = audio
                if not ipa_uk and text:
                    ipa_uk = text
            else:
                if not ipa_us and text:
                    ipa_us = text
                if not audio_us and audio:
                    audio_us = audio

        if not ipa_us:
            ipa_us = (api_entry.get("phonetic") or "").strip()
        if not ipa_uk:
            ipa_uk = ipa_us

        for m in api_entry.get("meanings", []):
            pos = m.get("partOfSpeech", "")
            defs = []
            for d in m.get("definitions", [])[:3]:
                def_text = d.get("definition", "").strip()
                ex_text = (d.get("example") or "").strip()
                if ex_text:
                    collected_examples.append(ex_text)
                if def_text:
                    defs.append({"definition": def_text, "example": ex_text})
                all_synonyms.extend(d.get("synonyms", []) or [])
                all_antonyms.extend(d.get("antonyms", []) or [])
            all_synonyms.extend(m.get("synonyms", []) or [])
            all_antonyms.extend(m.get("antonyms", []) or [])
            if defs:
                meanings_out.append({"part_of_speech": pos, "definitions": defs})

    primary_pos = meanings_out[0]["part_of_speech"] if meanings_out else "word"
    primary_def = (
        meanings_out[0]["definitions"][0]["definition"]
        if meanings_out and meanings_out[0]["definitions"]
        else f"An English {primary_pos} used in reading and conversation."
    )
    examples = _build_examples(normalized, primary_pos, collected_examples, context_sentence)
    examples_hindi: List[str] = []
    async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}) as client:
        for ex in examples:
            hi_ex = await _fetch_hindi_meaning(client, ex)
            examples_hindi.append(hi_ex)

    # Deduplicate synonyms/antonyms
    synonyms = list(dict.fromkeys([s for s in all_synonyms if s]))[:6]
    antonyms = list(dict.fromkeys([a for a in all_antonyms if a]))[:6]

    ipa_final_us = ipa_us or phonetics_info.get("ipa_fallback", "")
    ipa_final_uk = ipa_uk or ipa_final_us

    result: Dict[str, Any] = {
        "word": normalized,
        "display_word": normalized.capitalize(),
        "friendly_pronunciation": phonetics_info["friendly_pronunciation"],
        "ipa": ipa_final_us,
        "ipa_us": ipa_final_us,
        "ipa_uk": ipa_final_uk,
        "audio_us": audio_us,
        "audio_uk": audio_uk,
        "syllables": phonetics_info["syllables"],
        "friendly_syllables": phonetics_info.get("friendly_syllables", phonetics_info["syllables"]),
        "stressed_syllable": phonetics_info["stressed_syllable"],
        "stress_explanation": phonetics_info["stress_explanation"],
        "hindi_meaning": hindi_meaning or "अर्थ उपलब्ध नहीं है",
        "part_of_speech": primary_pos,
        "definition": primary_def,
        "meanings": meanings_out[:3],
        "examples": examples,
        "examples_hindi": examples_hindi,
        "synonyms": synonyms,
        "antonyms": antonyms,
        "found_in_dictionary": api_entry is not None,
        "cached": False,
    }

    with db_session() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO dictionary_cache (word, payload_json, updated_at)
            VALUES (?, ?, ?)
            """,
            (normalized, json.dumps(result, ensure_ascii=False), datetime.now(timezone.utc).isoformat()),
        )

    return result
