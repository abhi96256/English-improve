from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from typing import Iterator

from .config import DB_PATH


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                filename TEXT NOT NULL,
                file_type TEXT NOT NULL,
                file_path TEXT NOT NULL,
                total_pages INTEGER NOT NULL DEFAULT 1,
                total_words INTEGER NOT NULL DEFAULT 0,
                last_page INTEGER NOT NULL DEFAULT 1,
                scroll_position REAL NOT NULL DEFAULT 0.0,
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                last_read_at TEXT
            );

            CREATE TABLE IF NOT EXISTS document_pages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                content TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
                UNIQUE(document_id, page_number)
            );

            CREATE TABLE IF NOT EXISTS bookmarks (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                paragraph_index INTEGER NOT NULL,
                excerpt TEXT NOT NULL,
                note TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS highlights (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                paragraph_index INTEGER NOT NULL,
                word_start INTEGER NOT NULL,
                word_end INTEGER NOT NULL,
                selected_text TEXT NOT NULL,
                color TEXT NOT NULL DEFAULT 'amber',
                created_at TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS dictionary_cache (
                word TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS vocabulary (
                id TEXT PRIMARY KEY,
                word TEXT NOT NULL UNIQUE,
                pronunciation TEXT NOT NULL DEFAULT '',
                ipa TEXT NOT NULL DEFAULT '',
                hindi_meaning TEXT NOT NULL DEFAULT '',
                definition TEXT NOT NULL DEFAULT '',
                part_of_speech TEXT NOT NULL DEFAULT '',
                example_sentence TEXT NOT NULL DEFAULT '',
                syllables_json TEXT NOT NULL DEFAULT '[]',
                stressed_syllable INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'learning',
                review_count INTEGER NOT NULL DEFAULT 0,
                last_reviewed_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reading_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                document_id TEXT,
                seconds_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS speaking_history (
                id TEXT PRIMARY KEY,
                target_text TEXT NOT NULL,
                spoken_text TEXT NOT NULL,
                accuracy REAL NOT NULL,
                missed_words_json TEXT NOT NULL DEFAULT '[]',
                extra_words_json TEXT NOT NULL DEFAULT '[]',
                feedback TEXT NOT NULL DEFAULT '',
                accent TEXT NOT NULL DEFAULT 'us',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                preferred_accent TEXT NOT NULL DEFAULT 'us',
                tts_speed REAL NOT NULL DEFAULT 1.0,
                font_size INTEGER NOT NULL DEFAULT 18,
                line_spacing REAL NOT NULL DEFAULT 1.8,
                theme TEXT NOT NULL DEFAULT 'light',
                daily_goal_minutes INTEGER NOT NULL DEFAULT 15
            );

            INSERT OR IGNORE INTO settings (id) VALUES (1);
            """
        )
