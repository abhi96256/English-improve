from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from ..database import db_session

router = APIRouter(prefix="/api/vocabulary", tags=["vocabulary"])


class VocabCreate(BaseModel):
    word: str
    pronunciation: str = ""
    ipa: str = ""
    hindi_meaning: str = ""
    definition: str = ""
    part_of_speech: str = ""
    example_sentence: str = ""
    syllables: List[str] = []
    stressed_syllable: int = 0


class VocabUpdate(BaseModel):
    status: Optional[str] = None
    reviewed: bool = False


def _row_to_vocab(row) -> dict:
    d = dict(row)
    try:
        d["syllables"] = json.loads(d.pop("syllables_json", "[]"))
    except Exception:
        d["syllables"] = []
    return d


@router.get("")
def list_vocabulary(status: Optional[str] = Query(None), q: Optional[str] = Query(None)):
    sql = "SELECT * FROM vocabulary WHERE 1=1"
    params: list = []
    if status in {"learning", "learned"}:
        sql += " AND status = ?"
        params.append(status)
    if q and q.strip():
        like = f"%{q.strip().lower()}%"
        sql += " AND (LOWER(word) LIKE ? OR LOWER(hindi_meaning) LIKE ? OR LOWER(definition) LIKE ?)"
        params.extend([like, like, like])
    sql += " ORDER BY created_at DESC"

    with db_session() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_vocab(r) for r in rows]


@router.get("/revision")
def get_daily_revision(limit: int = Query(15, ge=1, le=50)):
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT * FROM vocabulary
            ORDER BY CASE WHEN status = 'learning' THEN 0 ELSE 1 END,
                     COALESCE(last_reviewed_at, '') ASC,
                     review_count ASC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [_row_to_vocab(r) for r in rows]


@router.post("")
def add_vocabulary(body: VocabCreate):
    clean_word = body.word.strip().lower()
    if not clean_word:
        raise HTTPException(status_code=400, detail="Word cannot be empty.")
    now = datetime.now(timezone.utc).isoformat()
    vocab_id = str(uuid.uuid4())

    with db_session() as conn:
        existing = conn.execute("SELECT * FROM vocabulary WHERE word = ?", (clean_word,)).fetchone()
        if existing:
            return _row_to_vocab(existing)

        conn.execute(
            """
            INSERT INTO vocabulary (
                id, word, pronunciation, ipa, hindi_meaning, definition,
                part_of_speech, example_sentence, syllables_json, stressed_syllable,
                status, review_count, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'learning', 0, ?)
            """,
            (
                vocab_id,
                clean_word,
                body.pronunciation,
                body.ipa,
                body.hindi_meaning,
                body.definition,
                body.part_of_speech,
                body.example_sentence,
                json.dumps(body.syllables),
                body.stressed_syllable,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM vocabulary WHERE id = ?", (vocab_id,)).fetchone()
    return _row_to_vocab(row)


@router.patch("/{vocab_id}")
def update_vocabulary(vocab_id: str, body: VocabUpdate):
    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        row = conn.execute("SELECT * FROM vocabulary WHERE id = ?", (vocab_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Vocabulary word not found.")

        new_status = body.status if body.status in {"learning", "learned"} else row["status"]
        new_count = row["review_count"] + (1 if body.reviewed else 0)
        new_reviewed_at = now if body.reviewed else row["last_reviewed_at"]

        conn.execute(
            """
            UPDATE vocabulary
            SET status = ?, review_count = ?, last_reviewed_at = ?
            WHERE id = ?
            """,
            (new_status, new_count, new_reviewed_at, vocab_id),
        )
        updated = conn.execute("SELECT * FROM vocabulary WHERE id = ?", (vocab_id,)).fetchone()
    return _row_to_vocab(updated)


@router.delete("/{vocab_id}")
def delete_vocabulary(vocab_id: str):
    with db_session() as conn:
        conn.execute("DELETE FROM vocabulary WHERE id = ?", (vocab_id,))
    return {"deleted": True}
