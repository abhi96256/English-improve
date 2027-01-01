from __future__ import annotations

import random
import re
from typing import Any, Dict, List, Tuple

import httpx

RANDOM_QUESTIONS: List[str] = [
    "What is something small that made you smile recently?",
    "If you could learn any new skill in one week, what would you pick and why?",
    "Do you prefer mornings or late nights, and what does your ideal weekend look like?",
    "Tell me about your favorite meal or street food. What makes it so good?",
    "What kind of music or movies do you enjoy when you want to relax?",
    "If you had a free plane ticket to anywhere in the world, where would you fly?",
    "What is one habit you are trying to build this month?",
    "Do you like working alone or in a team? Tell me why!",
    "What was the best advice someone ever gave you?",
    "Imagine we are meeting at a café for the first time — how would you introduce yourself?",
]

SCENARIOS: Dict[str, Dict[str, Any]] = {
    "daily": {
        "title": "Daily Casual Chat",
        "coach_name": "Emma",
        "role": "Friendly English Partner",
        "opening": "Hi! I'm Emma. It's great to talk with you today. How is your day going so far?",
        "follow_ups": [
            "That sounds interesting! What do you usually like to do in your free time?",
            "Nice! Have you watched any good movies or read anything interesting recently?",
            "I see! What is one goal you are working on this week?",
            "That's awesome. If you could travel anywhere for a weekend, where would you go and why?",
        ],
    },
    "interview": {
        "title": "Job Interview Practice",
        "coach_name": "Emma",
        "role": "Hiring Manager",
        "opening": "Hello! Welcome to the interview. To start, could you briefly introduce yourself and tell me about your background?",
        "follow_ups": [
            "Thank you for sharing that. What would you say is your biggest strength?",
            "Great! Can you tell me about a challenge you solved recently?",
            "Why are you interested in this role, and what do you hope to learn?",
            "Do you have any questions for me about the team or the work?",
        ],
    },
    "travel": {
        "title": "Café & Travel",
        "coach_name": "Emma",
        "role": "Barista & Local Guide",
        "opening": "Good morning! Welcome to Sunshine Café. What can I get started for you today?",
        "follow_ups": [
            "Sure thing! Would you like that hot or iced, and anything to eat with it?",
            "Got it! Are you visiting the city for work or just exploring around?",
            "Oh lovely! Have you visited the central museum or the riverside park yet?",
            "Here is your order. Let me know if you need directions to anywhere nearby!",
        ],
    },
    "office": {
        "title": "Office & Team Standup",
        "coach_name": "Emma",
        "role": "Team Lead",
        "opening": "Hey! Thanks for hopping on a quick call. How is your current task progressing?",
        "follow_ups": [
            "Got it, thanks for the update. Are you facing any blockers I can help with?",
            "Makes sense! What is your main priority for tomorrow?",
            "Sounds like a solid plan. Do we need anyone else from the team to review it?",
            "Awesome work. Let's sync again tomorrow morning!",
        ],
    },
}

# Common spoken English learner patterns -> (regex, issue_explanation, corrected_replacement)
COMMON_PATTERNS: List[Tuple[str, str, str]] = [
    (r"\bi\s+am\s+agree\b", "Use 'I agree' instead of 'I am agree' ('agree' is already a verb).", "I agree"),
    (r"\bi\s+am\s+not\s+agree\b", "Use 'I don't agree' instead of 'I am not agree'.", "I don't agree"),
    (r"\bdidn'?t\s+went\b", "After 'didn't', always use the base verb 'go' instead of 'went'.", "didn't go"),
    (r"\bdidn'?t\s+came\b", "After 'didn't', use the base verb 'come' instead of 'came'.", "didn't come"),
    (r"\bdidn'?t\s+did\b", "After 'didn't', use the base verb 'do' instead of 'did'.", "didn't do"),
    (r"\bdidn'?t\s+knew\b", "After 'didn't', use the base verb 'know' instead of 'knew'.", "didn't know"),
    (r"\bmore\s+better\b", "'Better' is already comparative — say 'much better' instead of 'more better'.", "much better"),
    (r"\bmore\s+easier\b", "'Easier' is already comparative — say 'much easier' instead of 'more easier'.", "much easier"),
    (r"\bvery\s+much\s+good\b", "Say 'really good' or 'very good' instead of 'very much good'.", "really good"),
    (r"\bmyself\s+([A-Z]?[a-z]+)\b", "Instead of 'Myself [Name]', introduce yourself naturally as 'I am [Name]' or 'My name is [Name]'.", r"I am \1"),
    (r"\bi\s+am\s+belong\s+to\b", "Say 'I belong to' or 'I am from' instead of 'I am belong to'.", "I am from"),
    (r"\bi\s+am\s+having\s+(a\s+)?(doubt|question|problem|car|laptop)\b", "For possession or questions, 'I have' sounds much more natural than 'I am having'.", r"I have \1\2"),
    (r"\bplease\s+revert\s+back\b", "'Revert' already means reply/return — just say 'please reply' or 'please get back to me'.", "please get back to me"),
    (r"\breturn\s+back\b", "'Return' already means go/come back — just say 'return' or 'come back'.", "return"),
    (r"\bdiscuss\s+about\b", "Do not use 'about' after 'discuss' — say 'discuss [topic]' directly.", "discuss"),
    (r"\bexplain\s+me\b", "Say 'explain to me' instead of 'explain me'.", "explain to me"),
    (r"\btell\s+to\s+me\b", "Say 'tell me' without 'to'.", "tell me"),
    (r"\bsay\s+me\b", "Say 'tell me' instead of 'say me'.", "tell me"),
    (r"\byesterday\s+night\b", "Native speakers say 'last night' instead of 'yesterday night'.", "last night"),
    (r"\btoday\s+morning\b", "Say 'this morning' instead of 'today morning'.", "this morning"),
    (r"\bi\s+bath\b", "'Bath' is a noun — say 'I take a bath' (or 'I took a bath' for today's past routine).", "I took a bath"),
    (r"\btake\s+bath\b", "Include 'a': say 'take a bath' or 'take a shower'.", "take a bath"),
    (r"\bafter\s+that\s+then\b", "Using both 'after that' and 'then' together is repetitive — use just one ('after that,' or 'then').", "after that,"),
    (r"\bthen\s+after\s+that\b", "Using both 'then' and 'after that' is repetitive — use just 'after that,'.", "after that,"),
    (r"\b(am\s+)?doing\s+(my\s+)?(facebook|instagram|youtube|whatsapp|snapchat|twitter)\b", "We don't 'do' social media — say 'scrolling through' or 'checking' (e.g., 'checking Facebook').", r"am checking \3"),
    (r"\bat\s+this\s+present\s+time\b", "'At this present time' sounds very formal/wordy — say 'right now' or 'at the moment'.", "right now"),
    (r"\bin\s+this\s+present\s+time\b", "Say 'right now' or 'at the moment' instead of 'in this present time'.", "right now"),
    (r"\bhe\s+don'?t\b", "With 'he/she/it', use 'doesn't' instead of 'don't'.", "he doesn't"),
    (r"\bshe\s+don'?t\b", "With 'he/she/it', use 'doesn't' instead of 'don't'.", "she doesn't"),
    (r"\bcousin\s+(brother|sister)\b", "In English, just say 'cousin' (no need to add 'brother' or 'sister').", "cousin"),
    (r"\b(?:i\s+)?boot(?:s|ed)?\s+my\s+teeth\b", "Did you mean 'brushed my teeth'? ('brush' is used for teeth).", "I brushed my teeth"),
    (r"\bi\s+take\s+a\s+bath\s+after\s+that\b", "For today's past morning routine, use past tense: 'I took a bath after that'.", "I took a bath after that"),
]

# Common Hinglish/Hindi words learners say when they forget the English word mid-sentence
# (Avoid short 2-letter words like 'so', 'in', 'to' that collide with real English words)
HINGLISH_TO_ENGLISH: List[Tuple[str, str, str]] = [
    (r"\b(?:jaga|jagi|utha|uthi)\b", "woke up", "For 'जागा / उठा', say 'woke up' or 'got up'."),
    (r"\b(?:nahaya|nahayi)\b", "took a bath", "For 'नहाया', say 'took a bath' or 'had a shower'."),
    (r"\b(?:khaya|khayi)\b", "ate", "For 'खाया', say 'ate' or 'had' (e.g., 'I had breakfast')."),
    (r"\b(?:piya|piyi)\b", "drank", "For 'पिया', say 'drank' or 'had' (e.g., 'I had tea')."),
    (r"\b(?:soya|soyi)\b", "slept", "For 'सोया', say 'slept' or 'went to sleep'."),
    (r"\b(?:gaya|gayi|gaye)\b", "went", "For 'गया', say 'went' (e.g., 'I went to the office')."),
    (r"\b(?:aaya|aayi|aaye)\b", "came", "For 'आया', say 'came' (e.g., 'I came home')."),
    (r"\b(?:dekha|dekhi)\b", "watched", "For 'देखा', say 'watched' (TV/movie) or 'saw'."),
    (r"\b(?:padha|padhi)\b", "studied", "For 'पढ़ा', say 'studied' or 'read'."),
    (r"\b(?:bhul\s+gaya|bhul\s+gayi)\b", "forgot", "For 'भूल गया', say 'forgot'."),
    (r"\b(?:thak\s+gaya|thak\s+gayi)\b", "got tired", "For 'थक गया', say 'got tired' or 'felt tired'."),
    (r"\b(?:nashta|nasta)\b", "breakfast", "For 'नाश्ता', say 'breakfast' (e.g., 'I had breakfast')."),
    (r"\b(?:bhookh|bhukh)\b", "hungry", "For 'भूख', say 'I am hungry'."),
    (r"\b(?:ghar)\b", "home", "For 'घर', say 'home'."),
    (r"\b(?:dost)\b", "friend", "For 'दोस्त', say 'friend'."),
]

HINGLISH_MARKERS = {
    "maine", "mujhe", "uske", "alava", "alawa", "bahut", "sari", "saari", "chij", "cheez",
    "banai", "banaya", "jo", "hai", "hain", "tha", "thi", "hoon", "raha", "rahi", "kiya",
    "liye", "mera", "meri", "hum", "aap", "kuch", "bhi", "mein", "aur", "lekin", "kyunki",
    "phir", "abhi", "kaise", "kya", "kyu", "kyon", "nahi", "haan", "accha", "achha",
    "samajh", "bolna", "bata", "karna", "karta", "karti", "wala", "wali",
}


async def _translate_hinglish_to_english(text: str) -> str:
    try:
        async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}, timeout=6.0) as client:
            r = await client.get(
                "https://clients5.google.com/translate_a/t",
                params={"client": "dict-chrome-ex", "sl": "hi", "tl": "en", "q": text},
            )
            if r.status_code == 200:
                data = r.json()
                if isinstance(data, list) and data and isinstance(data[0], str):
                    return data[0].strip()
            r2 = await client.get(
                "https://api.mymemory.translated.net/get",
                params={"q": text, "langpair": "hi|en", "de": "fluentpage.app@gmail.com"},
            )
            if r2.status_code == 200:
                t = r2.json().get("responseData", {}).get("translatedText", "").strip()
                if t and "MYMEMORY WARNING" not in t.upper():
                    return t
    except Exception:
        pass
    return ""


async def _extract_and_translate_hinglish_spans(text: str) -> Tuple[str, List[Dict[str, str]]]:
    """Detect full Hindi/Hinglish clauses inside an English sentence and translate them."""
    words = text.split()
    hinglish_indices = [
        idx for idx, w in enumerate(words)
        if re.sub(r"[^a-zA-Z]", "", w).lower() in HINGLISH_MARKERS or bool(re.search(r"[\u0900-\u097F]", w))
    ]
    if len(hinglish_indices) < 2:
        return text, []

    start_idx = hinglish_indices[0]
    hinglish_span = " ".join(words[start_idx:])
    prefix = " ".join(words[:start_idx]).strip()
    translated = await _translate_hinglish_to_english(hinglish_span)
    if not translated or translated.lower() == hinglish_span.lower():
        return text, []

    new_text = f"{prefix}. {translated}" if prefix else translated
    issue = {
        "wrong": hinglish_span,
        "suggestion": translated,
        "reason": "You spoke this part in Hindi/Hinglish — here is how to say it in natural English!",
    }
    return new_text, [issue]


async def _check_languagetool(text: str) -> List[Dict[str, str]]:
    """Use free public LanguageTool API as an extra grammar/phrasing check (no API key needed)."""
    try:
        async with httpx.AsyncClient(timeout=4.5) as client:
            resp = await client.post(
                "https://api.languagetool.org/v2/check",
                data={"text": text, "language": "en-US"},
            )
            if resp.status_code != 200:
                return []
            data = resp.json()
            issues = []
            for m in data.get("matches", [])[:4]:
                # Skip pure capitalization/punctuation nitpicks from speech recognition
                rule_cat = (m.get("rule", {}).get("category", {}).get("id") or "").upper()
                if rule_cat in {"CASING", "TYPOGRAPHY", "PUNCTUATION"}:
                    continue
                repls = [r.get("value") for r in (m.get("replacements") or []) if r.get("value")]
                offset = m.get("offset", 0)
                length = m.get("length", 0)
                fragment = text[offset : offset + length]
                issues.append(
                    {
                        "wrong": fragment,
                        "suggestion": repls[0] if repls else "",
                        "reason": m.get("message", "Grammar or phrasing improvement"),
                    }
                )
            return issues
    except Exception:
        return []


def _analyze_local_patterns(text: str) -> Tuple[str, List[Dict[str, str]]]:
    # Clean stray speech-to-text symbols like '@'
    corrected = re.sub(r"\s*@\s*", ", ", text.strip())
    issues: List[Dict[str, str]] = []

    for pattern, reason, replacement in COMMON_PATTERNS:
        match = re.search(pattern, corrected, flags=re.IGNORECASE)
        if match:
            wrong_part = match.group(0)
            fixed_part = re.sub(pattern, replacement, wrong_part, flags=re.IGNORECASE)
            # Avoid duplicate "am am" if user already had "I am doing"
            fixed_part = re.sub(r"\bam\s+am\b", "am", fixed_part, flags=re.IGNORECASE)
            corrected = re.sub(pattern, replacement, corrected, flags=re.IGNORECASE)
            corrected = re.sub(r"\bam\s+am\b", "am", corrected, flags=re.IGNORECASE)
            issues.append(
                {
                    "wrong": wrong_part,
                    "suggestion": fixed_part,
                    "reason": reason,
                }
            )

    # Detect Hinglish/Hindi words used when the learner forgot the English word
    for pattern, eng_word, reason in HINGLISH_TO_ENGLISH:
        match = re.search(pattern, corrected, flags=re.IGNORECASE)
        if match:
            wrong_part = match.group(0)
            corrected = re.sub(pattern, eng_word, corrected, flags=re.IGNORECASE)
            issues.append(
                {
                    "wrong": wrong_part,
                    "suggestion": eng_word,
                    "reason": reason,
                }
            )

    # Detect missing action verb before a time like "and 9:00 a.m." / "9:00 a.m. update"
    time_gap = re.search(
        r"\b(?:and\s+)?(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?))(?:\s+update)?\b",
        corrected,
        flags=re.IGNORECASE,
    )
    if time_gap and not re.search(
        r"\b(woke up|got up|wake up|get up|slept|started|left|reached|arrived|ate|had)\s+(?:at\s+)?\d{1,2}",
        corrected,
        flags=re.IGNORECASE,
    ):
        time_str = time_gap.group(1)
        issues.append(
            {
                "wrong": time_gap.group(0),
                "suggestion": f"I woke up at {time_str}",
                "reason": f"Looks like you missed the action word before '{time_str}' — did you mean 'I woke up at {time_str}'?",
            }
        )
        corrected = corrected.replace(time_gap.group(0), f"I woke up at {time_str},", 1)

    # Fix tense consistency when talking about today's morning routine in present ("I get up at 9... I brush my teeth") after "took a bath"
    if re.search(r"\btook a bath\b", corrected, flags=re.IGNORECASE):
        if re.search(r"\bi\s+get\s+up\b", corrected, flags=re.IGNORECASE):
            issues.append(
                {
                    "wrong": "I get up",
                    "suggestion": "I got up / I woke up",
                    "reason": "Since you are talking about what you already did this morning, use past tense 'I woke up' or 'I got up'.",
                }
            )
            corrected = re.sub(r"\bi\s+get\s+up\b", "I woke up", corrected, flags=re.IGNORECASE)
        if re.search(r"\bi\s+brush\b", corrected, flags=re.IGNORECASE):
            issues.append(
                {
                    "wrong": "I brush",
                    "suggestion": "I brushed",
                    "reason": "Use past tense 'I brushed' to match your morning routine.",
                }
            )
            corrected = re.sub(r"\bi\s+brush\b", "I brushed", corrected, flags=re.IGNORECASE)

    # Capitalize first letter and standalone 'i'
    corrected = re.sub(r"\bi\b", "I", corrected)
    corrected = re.sub(r"\s+,", ",", corrected)
    corrected = re.sub(r",\s*,", ",", corrected)
    if corrected and corrected[0].islower():
        corrected = corrected[0].upper() + corrected[1:]
    if corrected and corrected[-1] not in ".!?":
        corrected += "."

    return corrected, issues


def _build_natural_better_version(corrected: str, user_text: str) -> str:
    words = user_text.strip().split()
    if len(words) <= 2:
        return f"Try speaking in a full sentence, for example: \"{corrected}\" — adding a little detail makes you sound much more confident!"
    return corrected


def _build_reply(scenario_id: str, user_text: str, turn_index: int) -> str:
    scenario = SCENARIOS.get(scenario_id, SCENARIOS["daily"])
    lower = user_text.lower()
    follow_ups = scenario["follow_ups"]
    if scenario_id == "daily" and turn_index >= len(follow_ups):
        next_q = random.choice(RANDOM_QUESTIONS)
    elif scenario_id == "daily" and turn_index > 0:
        # Mix scenario follow-ups with random questions for natural variety
        next_q = random.choice(follow_ups + RANDOM_QUESTIONS)
    else:
        next_q = follow_ups[turn_index % len(follow_ups)]

    # Contextual acknowledgement based on keywords
    if any(w in lower for w in ["good", "great", "fine", "awesome", "happy", "nice"]):
        ack = "I'm glad to hear that! "
    elif any(w in lower for w in ["tired", "busy", "hard", "difficult", "stress"]):
        ack = "I totally understand — busy days can be tiring! "
    elif any(w in lower for w in ["coffee", "tea", "latte", "sandwich", "order"]):
        ack = "Great choice! "
    elif any(w in lower for w in ["work", "project", "coding", "study", "office", "meeting"]):
        ack = "That sounds like meaningful work. "
    elif any(w in lower for w in ["name is", "i am", "i'm"]):
        ack = "It's wonderful to meet you! "
    else:
        ack = "Thanks for sharing that! "

    return ack + next_q


def _polish_user_sentence(corrected: str) -> str:
    """Turn run-on 'and ... and ...' into smooth, natural sentences with contractions."""
    s = corrected
    # Natural contractions
    s = re.sub(r"\bI am\b", "I'm", s)
    s = re.sub(r"\bIt is\b", "It's", s)
    s = re.sub(r"\bI have\b", "I've", s)
    s = re.sub(r"\bso well\b", "really well", s, flags=re.IGNORECASE)
    # Break long 'and' chains into clean sentences
    parts = [p.strip(" ,") for p in re.split(r"\s*,\s*|\s+\band\b\s+", s.rstrip(".!?")) if p.strip()]
    if len(parts) >= 3:
        first = parts[0][0].upper() + parts[0][1:]
        middle = ", ".join(parts[1:-1])
        last = parts[-1][0].upper() + parts[-1][1:]
        return f"{first}. {middle[0].upper() + middle[1:]}. {last}."
    return s


def _build_alternative_answers(
    scenario_id: str,
    user_text: str,
    corrected: str,
    last_ai_question: str = "",
) -> List[Dict[str, str]]:
    """Rewrite the user's OWN message in 2-3 natural, impressive ways, plus optional native variations."""
    polished = _polish_user_sentence(corrected)
    base_no_dot = corrected.rstrip(".!?")
    word_count = len(user_text.strip().split())

    # If the user gave a detailed answer (like a morning routine or multi-part thought),
    # directly rewrite THEIR exact idea in better, smoother English!
    if word_count >= 7:
        casual = polished
        confident = polished
        # Upgrade casual -> expressive confident phrasing
        confident = re.sub(r"\bI'm checking\b", "I'm just catching up on", confident)
        confident = re.sub(r"\btook a bath\b", "freshened up with a bath", confident)
        confident = re.sub(r"\bgoing really well\b", "off to a great start", confident)
        if confident == casual:
            confident = f"To be honest, {base_no_dot[0].lower() + base_no_dot[1:] if len(base_no_dot) > 1 else base_no_dot} — and I'm feeling pretty good about it!"

        return [
            {
                "style": "Smooth & Natural (Your Exact Idea)",
                "text": casual,
            },
            {
                "style": "Confident & Native-Sounding",
                "text": confident,
            },
        ]

    # For very short replies (1-6 words), show how to expand THEIR answer naturally
    q_lower = (last_ai_question or "").lower()
    if "how is your day" in q_lower or "day going" in q_lower:
        return [
            {
                "style": "Warm & Friendly",
                "text": f"{base_no_dot}! I've been keeping busy, and now I'm excited to practice English.",
            },
            {
                "style": "Relaxed & Natural",
                "text": "Pretty good so far, thanks for asking! How about your day?",
            },
        ]
    if "introduce yourself" in q_lower or "background" in q_lower or "name" in q_lower:
        return [
            {
                "style": "Confident & Natural",
                "text": f"{base_no_dot}. I'm really excited to be here and improve my communication skills.",
            },
            {
                "style": "Professional & Polite",
                "text": f"{base_no_dot}, and I enjoy learning new skills and taking on new challenges.",
            },
        ]

    return [
        {
            "style": "Polished & Confident",
            "text": f"{base_no_dot} — and I'd love to hear your thoughts on that too!",
        },
        {
            "style": "Natural Conversational",
            "text": f"Honestly, {base_no_dot[0].lower() + base_no_dot[1:] if len(base_no_dot) > 1 else base_no_dot}. It's been really nice.",
        },
    ]


async def process_conversation_turn(
    user_text: str,
    scenario_id: str = "daily",
    turn_index: int = 0,
    last_ai_question: str = "",
) -> Dict[str, Any]:
    clean = " ".join(user_text.strip().split())
    if not clean:
        raise ValueError("Please speak or type something first.")

    corrected, hinglish_issues = await _extract_and_translate_hinglish_spans(clean)
    corrected, local_issues = _analyze_local_patterns(corrected)
    local_issues = hinglish_issues + local_issues
    lt_issues = await _check_languagetool(corrected)

    # Merge issues without duplicates
    seen_wrong = {i["wrong"].lower() for i in local_issues}
    all_issues = list(local_issues)
    for item in lt_issues:
        if item["wrong"].lower() not in seen_wrong:
            all_issues.append(item)
            seen_wrong.add(item["wrong"].lower())

    # Apply first LanguageTool suggestion if local didn't already fix it
    if not local_issues and lt_issues and lt_issues[0].get("suggestion"):
        first = lt_issues[0]
        if first["wrong"] and first["wrong"] in corrected:
            corrected = corrected.replace(first["wrong"], first["suggestion"], 1)

    word_count = len(clean.split())
    if len(all_issues) == 0 and word_count >= 5:
        confidence_score = 95
        praise = "Bahut badhiya! Aapne bilkul natural aur sahi English boli."
    elif len(all_issues) == 0:
        confidence_score = 84
        praise = "Achha bola! Agli baar thoda lamba sentence bolne ki koshish karein — isse fluency aur badhegi."
    else:
        confidence_score = max(62, 90 - len(all_issues) * 10)
        praise = "Achhi koshish! Neeche dekhein kahan chhota sa improvement ho sakta hai:"

    better_sentence = _build_natural_better_version(corrected, clean)
    alternative_answers = _build_alternative_answers(scenario_id, clean, corrected, last_ai_question)
    ai_reply = _build_reply(scenario_id, clean, turn_index)

    return {
        "user_text": clean,
        "has_mistakes": len(all_issues) > 0,
        "issues": all_issues,
        "better_sentence": better_sentence,
        "alternative_answers": alternative_answers,
        "confidence_score": confidence_score,
        "hindi_tip": praise,
        "ai_reply": ai_reply,
        "next_turn_index": turn_index + 1,
    }


async def translate_forgotten_word(hindi_or_hinglish: str) -> Dict[str, str]:
    """Help a learner who forgot an English word (accepts Hindi or Hinglish like 'jaga')."""
    q = " ".join(hindi_or_hinglish.strip().split())
    if not q:
        raise ValueError("Please type a Hindi or Hinglish word.")

    for pattern, eng_word, reason in HINGLISH_TO_ENGLISH:
        if re.search(pattern, q, flags=re.IGNORECASE):
            return {"input": q, "english": eng_word, "tip": reason}

    # Try online translation (MyMemory) for general Hindi/Hinglish words
    try:
        async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}, timeout=6.0) as client:
            resp = await client.get(
                "https://api.mymemory.translated.net/get",
                params={"q": q, "langpair": "hi|en", "de": "fluentpage.app@gmail.com"},
            )
            if resp.status_code == 200:
                t = resp.json().get("responseData", {}).get("translatedText", "").strip()
                if t and t.lower() != q.lower():
                    return {
                        "input": q,
                        "english": t,
                        "tip": f"In English, '{q}' can be said as **'{t}'**.",
                    }
    except Exception:
        pass

    return {
        "input": q,
        "english": q,
        "tip": "Try writing the word in simple Hindi script (e.g. जागा) or English.",
    }
