from __future__ import annotations

import json
import re
from functools import lru_cache
from typing import Dict, List, Tuple

from ..config import CMUDICT_PATH

# ARPABET -> IPA and friendly respelling mappings
ARPABET_TO_IPA: Dict[str, str] = {
    "AA": "ɑ",
    "AE": "æ",
    "AH": "ʌ",
    "AO": "ɔ",
    "AW": "aʊ",
    "AY": "aɪ",
    "B": "b",
    "CH": "tʃ",
    "D": "d",
    "DH": "ð",
    "EH": "ɛ",
    "ER": "ɜr",
    "EY": "eɪ",
    "F": "f",
    "G": "g",
    "HH": "h",
    "IH": "ɪ",
    "IY": "i",
    "JH": "dʒ",
    "K": "k",
    "L": "l",
    "M": "m",
    "N": "n",
    "NG": "ŋ",
    "OW": "oʊ",
    "OY": "ɔɪ",
    "P": "p",
    "R": "r",
    "S": "s",
    "SH": "ʃ",
    "T": "t",
    "TH": "θ",
    "UH": "ʊ",
    "UW": "u",
    "V": "v",
    "W": "w",
    "Y": "j",
    "Z": "z",
    "ZH": "ʒ",
}

ARPABET_TO_FRIENDLY: Dict[str, str] = {
    "AA": "ah",
    "AE": "a",
    "AH": "uh",
    "AO": "aw",
    "AW": "ow",
    "AY": "eye",
    "B": "b",
    "CH": "ch",
    "D": "d",
    "DH": "th",
    "EH": "eh",
    "ER": "er",
    "EY": "ay",
    "F": "f",
    "G": "g",
    "HH": "h",
    "IH": "ih",
    "IY": "ee",
    "JH": "j",
    "K": "k",
    "L": "l",
    "M": "m",
    "N": "n",
    "NG": "ng",
    "OW": "oh",
    "OY": "oy",
    "P": "p",
    "R": "r",
    "S": "s",
    "SH": "sh",
    "T": "t",
    "TH": "th",
    "UH": "oo",
    "UW": "oo",
    "V": "v",
    "W": "w",
    "Y": "y",
    "Z": "z",
    "ZH": "zh",
}


@lru_cache(maxsize=1)
def _load_cmudict() -> Dict[str, str]:
    if not CMUDICT_PATH.exists():
        return {}
    try:
        return json.loads(CMUDICT_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _ordinal(n: int) -> str:
    if n == 1:
        return "1st"
    if n == 2:
        return "2nd"
    if n == 3:
        return "3rd"
    return f"{n}th"


def _heuristic_syllables(word: str) -> List[str]:
    w = re.sub(r"[^a-z]", "", word.lower())
    if len(w) <= 3:
        return [w] if w else []
    # Split around vowel groups
    parts = re.findall(r"[^aeiouy]*[aeiouy]+(?:[^aeiouy](?![aeiouy]))?", w)
    if not parts:
        return [w]
    # Merge trailing silent 'e' if it became its own chunk
    if len(parts) > 1 and parts[-1] == "e":
        parts[-2] += parts[-1]
        parts.pop()
    # Attach leftover trailing consonants
    joined_len = sum(len(p) for p in parts)
    if joined_len < len(w):
        parts[-1] += w[joined_len:]
    return parts


def _phonemes_to_syllables(phonemes: List[str]) -> Tuple[List[str], List[str], int, str]:
    """Split ARPABET phonemes into syllable groups, returning (friendly_syllables, ipa_parts, stressed_idx, ipa_str)."""
    vowel_indices = [i for i, p in enumerate(phonemes) if re.search(r"[012]$", p)]
    if not vowel_indices:
        return [], [], 0, ""

    # Determine primary stress syllable index
    stressed_idx = 0
    for idx, v_pos in enumerate(vowel_indices):
        if phonemes[v_pos].endswith("1"):
            stressed_idx = idx
            break

    # Partition phonemes into syllable buckets around each vowel
    buckets: List[List[str]] = [[] for _ in vowel_indices]
    prev_end = 0
    for s_idx, v_pos in enumerate(vowel_indices):
        if s_idx == len(vowel_indices) - 1:
            buckets[s_idx] = phonemes[prev_end:]
        else:
            next_v = vowel_indices[s_idx + 1]
            inter = next_v - v_pos - 1
            # Keep at most 1 onset consonant for next syllable if multiple consonants exist
            split_at = v_pos + 1 + max(0, inter - 1)
            buckets[s_idx] = phonemes[prev_end:split_at]
            prev_end = split_at

    friendly_syllables: List[str] = []
    ipa_syllables: List[str] = []
    for s_idx, bucket in enumerate(buckets):
        f_parts = []
        i_parts = []
        for p in bucket:
            base = re.sub(r"[012]$", "", p)
            f_parts.append(ARPABET_TO_FRIENDLY.get(base, base.lower()))
            i_parts.append(ARPABET_TO_IPA.get(base, base.lower()))
        f_syl = "".join(f_parts)
        if s_idx == stressed_idx and len(buckets) > 1:
            f_syl = f_syl.upper()
        friendly_syllables.append(f_syl)
        ipa_str = "".join(i_parts)
        if s_idx == stressed_idx and len(buckets) > 1:
            ipa_str = "ˈ" + ipa_str
        ipa_syllables.append(ipa_str)

    return friendly_syllables, ipa_syllables, stressed_idx, "/" + "".join(ipa_syllables) + "/"


def analyze_pronunciation(word: str) -> dict:
    clean = re.sub(r"[^a-zA-Z'-]", "", word).lower().strip("'-")
    if not clean:
        return {
            "syllables": [],
            "stressed_syllable": 0,
            "stress_explanation": "",
            "friendly_pronunciation": word,
            "ipa_fallback": "",
        }

    cmudict = _load_cmudict()
    arpabet = cmudict.get(clean)
    word_syllables = _heuristic_syllables(clean)

    if arpabet:
        phonemes = arpabet.split()
        friendly_syls, _, stressed_idx, ipa_str = _phonemes_to_syllables(phonemes)
        if friendly_syls:
            # Align written syllables count if close, otherwise use friendly_syls
            display_syls = word_syllables if len(word_syllables) == len(friendly_syls) else friendly_syls
            friendly_respelling = "-".join(friendly_syls)
            if len(friendly_syls) == 1:
                explanation = f"Single-syllable word: say '{friendly_syls[0]}' clearly."
            else:
                explanation = (
                    f"Stress is on the {_ordinal(stressed_idx + 1)} syllable: "
                    f"{friendly_respelling}."
                )
            return {
                "syllables": display_syls,
                "friendly_syllables": friendly_syls,
                "stressed_syllable": stressed_idx,
                "stress_explanation": explanation,
                "friendly_pronunciation": friendly_respelling,
                "ipa_fallback": ipa_str,
            }

    # Heuristic fallback
    sylls = word_syllables or [clean]
    stressed_idx = 0
    if len(sylls) > 1:
        formatted = [s.upper() if i == stressed_idx else s for i, s in enumerate(sylls)]
        friendly = "-".join(formatted)
        explanation = f"Stress is typically on the {_ordinal(stressed_idx + 1)} syllable: {friendly}."
    else:
        friendly = sylls[0]
        explanation = f"Single-syllable word: say '{friendly}' clearly."

    return {
        "syllables": sylls,
        "friendly_syllables": sylls,
        "stressed_syllable": stressed_idx,
        "stress_explanation": explanation,
        "friendly_pronunciation": friendly,
        "ipa_fallback": "",
    }
