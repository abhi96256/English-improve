from __future__ import annotations

import io
from fastapi.testclient import TestClient

from app.database import init_db
from app.main import app
from app.services.phonetics import analyze_pronunciation
from app.services.dictionary_service import normalize_word


init_db()
client = TestClient(app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_phonetics_and_normalization():
    assert normalize_word('"Beautiful,"') == "beautiful"
    assert normalize_word("reader's") == "reader"
    info = analyze_pronunciation("beautiful")
    assert len(info["syllables"]) >= 2
    assert info["friendly_pronunciation"]
    assert info["stress_explanation"]


def test_document_lifecycle():
    sample_text = (
        "Learning English is a rewarding journey.\n\n"
        "Every day you can read a few paragraphs, listen to natural pronunciation, "
        "and practice speaking aloud with confidence."
    )
    files = {"file": ("sample_story.txt", io.BytesIO(sample_text.encode("utf-8")), "text/plain")}
    upload_res = client.post("/api/documents/upload", files=files)
    assert upload_res.status_code == 200
    doc = upload_res.json()
    doc_id = doc["id"]
    assert doc["total_pages"] == 1

    page_res = client.get(f"/api/documents/{doc_id}/page/1")
    assert page_res.status_code == 200
    assert "rewarding journey" in page_res.json()["content"]

    search_res = client.get(f"/api/documents/{doc_id}/search?q=pronunciation")
    assert search_res.status_code == 200
    assert len(search_res.json()["matches"]) == 1

    prog_res = client.patch(f"/api/documents/{doc_id}/progress", json={"last_page": 1, "scroll_position": 0.4})
    assert prog_res.status_code == 200
    assert prog_res.json()["scroll_position"] == 0.4

    bm_res = client.post(
        f"/api/documents/{doc_id}/bookmarks",
        json={"page_number": 1, "paragraph_index": 0, "excerpt": "Learning English"},
    )
    assert bm_res.status_code == 200

    hl_res = client.post(
        f"/api/documents/{doc_id}/highlights",
        json={
            "page_number": 1,
            "paragraph_index": 0,
            "word_start": 0,
            "word_end": 1,
            "selected_text": "Learning English",
        },
    )
    assert hl_res.status_code == 200

    del_res = client.delete(f"/api/documents/{doc_id}")
    assert del_res.status_code == 200


def test_vocabulary_and_progress():
    add_res = client.post(
        "/api/vocabulary",
        json={
            "word": "eloquent",
            "pronunciation": "EL-uh-kwuhnt",
            "ipa": "/ˈɛləkwənt/",
            "hindi_meaning": "वाक्पटु",
            "definition": "Fluent or persuasive in speaking or writing.",
            "part_of_speech": "adjective",
            "example_sentence": "She gave an eloquent speech.",
            "syllables": ["el", "o", "quent"],
            "stressed_syllable": 0,
        },
    )
    assert add_res.status_code == 200
    vocab_id = add_res.json()["id"]

    upd_res = client.patch(f"/api/vocabulary/{vocab_id}", json={"status": "learned", "reviewed": True})
    assert upd_res.status_code == 200
    assert upd_res.json()["status"] == "learned"
    assert upd_res.json()["review_count"] == 1

    log_res = client.post("/api/progress/reading-time", json={"seconds_read": 120})
    assert log_res.status_code == 200

    speak_res = client.post(
        "/api/progress/speaking",
        json={
            "target_text": "This is a beautiful place.",
            "spoken_text": "This is a beautiful place",
            "accuracy": 100.0,
            "missed_words": [],
            "extra_words": [],
            "feedback": "Great clarity!",
            "accent": "us",
        },
    )
    assert speak_res.status_code == 200

    dash_res = client.get("/api/progress/dashboard")
    assert dash_res.status_code == 200
    assert dash_res.json()["daily_reading_seconds"] >= 120

    client.delete(f"/api/vocabulary/{vocab_id}")


def test_conversation_coach():
    sc_res = client.get("/api/conversation/scenarios")
    assert sc_res.status_code == 200
    assert len(sc_res.json()) >= 4

    turn_res = client.post(
        "/api/conversation/turn",
        json={"user_text": "I am agree with you and I didn't went yesterday", "scenario": "daily", "turn_index": 0},
    )
    assert turn_res.status_code == 200
    data = turn_res.json()
    assert data["has_mistakes"] is True
    assert len(data["issues"]) >= 2
    assert "I agree" in data["better_sentence"]
    assert "didn't go" in data["better_sentence"]
    assert data["ai_reply"]
