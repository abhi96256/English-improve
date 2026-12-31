from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

from ..config import DATA_DIR
from ..database import db_session
from .document_parser import parse_document

STARTER_DIR = DATA_DIR / "starter_books"


def seed_starter_books_if_empty() -> None:
    """Automatically add the built-in ~40-page starter book if the user's library is empty."""
    book_path = STARTER_DIR / "siddhartha.txt"
    if not book_path.exists():
        return

    with db_session() as conn:
        exists = conn.execute("SELECT 1 FROM documents WHERE id = 'starter-siddhartha'").fetchone()
        if exists:
            return

    _, pages, total_words = parse_document(book_path, "txt")
    doc_id = "starter-siddhartha"
    now = datetime.now(timezone.utc).isoformat()
    title = "Siddhartha — Hermann Hesse (Starter Book)"

    with db_session() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO documents (
                id, title, filename, file_type, file_path,
                total_pages, total_words, last_page, scroll_position,
                completed, created_at, last_read_at
            ) VALUES (?, ?, ?, 'txt', ?, ?, ?, 1, 0.0, 0, ?, ?)
            """,
            (doc_id, title, "siddhartha.txt", str(book_path), len(pages), total_words, now, now),
        )
        conn.executemany(
            "INSERT OR IGNORE INTO document_pages (document_id, page_number, content) VALUES (?, ?, ?)",
            [(doc_id, idx + 1, content) for idx, content in enumerate(pages)],
        )
