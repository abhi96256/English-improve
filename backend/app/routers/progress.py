from __future__ import annotations

import json
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from ..database import db_session

router = APIRouter(prefix="/api/progress", tags=["progress"])


class ReadingTimeLog(BaseModel):
    document_id: Optional[str] = None
    seconds_read: int


class SpeakingLog(BaseModel):
    target_text: str
    spoken_text: str
    accuracy: float
    missed_words: List[str] = []
    extra_words: List[str] = []
    feedback: str = ""
    accent: str = "us"


def _compute_streak(active_dates: set[str]) -> int:
    if not active_dates:
        return 0
    today = date.today()
    streak = 0
    cursor = today
    if cursor.isoformat() not in active_dates:
        cursor = today - timedelta(days=1)
        if cursor.isoformat() not in active_dates:
            return 0
    while cursor.isoformat() in active_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


@router.post("/reading-time")
def log_reading_time(body: ReadingTimeLog):
    if body.seconds_read <= 0:
        return {"logged": 0}
    today_str = date.today().isoformat()
    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        conn.execute(
            "INSERT INTO reading_sessions (date, document_id, seconds_read, created_at) VALUES (?, ?, ?, ?)",
            (today_str, body.document_id, body.seconds_read, now),
        )
    return {"logged": body.seconds_read, "date": today_str}


@router.post("/speaking")
def log_speaking_attempt(body: SpeakingLog):
    entry_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO speaking_history (
                id, target_text, spoken_text, accuracy, missed_words_json,
                extra_words_json, feedback, accent, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                entry_id,
                body.target_text,
                body.spoken_text,
                round(body.accuracy, 1),
                json.dumps(body.missed_words),
                json.dumps(body.extra_words),
                body.feedback,
                body.accent,
                now,
            ),
        )
    return {"id": entry_id, "created_at": now}


@router.get("/dashboard")
def get_dashboard_progress():
    today_str = date.today().isoformat()
    with db_session() as conn:
        today_read_row = conn.execute(
            "SELECT COALESCE(SUM(seconds_read), 0) AS sec FROM reading_sessions WHERE date = ?",
            (today_str,),
        ).fetchone()
        total_read_row = conn.execute(
            "SELECT COALESCE(SUM(seconds_read), 0) AS sec FROM reading_sessions"
        ).fetchone()
        dates_rows = conn.execute(
            "SELECT DISTINCT date FROM reading_sessions WHERE seconds_read > 0"
        ).fetchall()
        speaking_dates = conn.execute(
            "SELECT DISTINCT substr(created_at, 1, 10) AS d FROM speaking_history"
        ).fetchall()

        vocab_counts = conn.execute(
            """
            SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN status = 'learned' THEN 1 ELSE 0 END), 0) AS learned,
                COALESCE(SUM(CASE WHEN status = 'learning' THEN 1 ELSE 0 END), 0) AS learning
            FROM vocabulary
            """
        ).fetchone()

        doc_counts = conn.execute(
            """
            SELECT
                COUNT(*) AS total_books,
                COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS books_completed
            FROM documents
            """
        ).fetchone()

        speaking_rows = conn.execute(
            "SELECT * FROM speaking_history ORDER BY created_at DESC LIMIT 20"
        ).fetchall()

        # Last 7 days reading minutes
        weekly_rows = conn.execute(
            """
            SELECT date, COALESCE(SUM(seconds_read), 0) AS sec
            FROM reading_sessions
            WHERE date >= ?
            GROUP BY date
            ORDER BY date ASC
            """,
            ((date.today() - timedelta(days=6)).isoformat(),),
        ).fetchall()

        settings_row = conn.execute("SELECT daily_goal_minutes FROM settings WHERE id = 1").fetchone()

    active_dates = {r["date"] for r in dates_rows} | {r["d"] for r in speaking_dates}
    streak = _compute_streak(active_dates)

    weekly_map = {r["date"]: round(r["sec"] / 60, 1) for r in weekly_rows}
    weekly_series = []
    for i in range(6, -1, -1):
        d = (date.today() - timedelta(days=i)).isoformat()
        weekly_series.append({"date": d, "minutes": weekly_map.get(d, 0.0)})

    speaking_history = []
    for r in speaking_rows:
        item = dict(r)
        item["missed_words"] = json.loads(item.pop("missed_words_json", "[]"))
        item["extra_words"] = json.loads(item.pop("extra_words_json", "[]"))
        speaking_history.append(item)

    avg_accuracy = (
        round(sum(s["accuracy"] for s in speaking_history) / len(speaking_history), 1)
        if speaking_history
        else 0.0
    )

    return {
        "daily_reading_seconds": today_read_row["sec"],
        "total_reading_seconds": total_read_row["sec"],
        "daily_goal_minutes": settings_row["daily_goal_minutes"] if settings_row else 15,
        "streak_days": streak,
        "total_words": vocab_counts["total"],
        "words_learned": vocab_counts["learned"],
        "words_learning": vocab_counts["learning"],
        "total_books": doc_counts["total_books"],
        "books_completed": doc_counts["books_completed"],
        "speaking_sessions_count": len(speaking_history),
        "average_speaking_accuracy": avg_accuracy,
        "speaking_history": speaking_history,
        "weekly_reading": weekly_series,
    }
