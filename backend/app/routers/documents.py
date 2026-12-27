from __future__ import annotations

import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel

from ..config import UPLOADS_DIR
from ..database import db_session
from ..services.document_parser import parse_document

router = APIRouter(prefix="/api/documents", tags=["documents"])

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".epub"}


class ProgressUpdate(BaseModel):
    last_page: int
    scroll_position: float = 0.0
    completed: Optional[bool] = None


class BookmarkCreate(BaseModel):
    page_number: int
    paragraph_index: int
    excerpt: str
    note: str = ""


class HighlightCreate(BaseModel):
    page_number: int
    paragraph_index: int
    word_start: int
    word_end: int
    selected_text: str
    color: str = "amber"


@router.get("")
def list_documents():
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, title, filename, file_type, total_pages, total_words,
                   last_page, scroll_position, completed, created_at, last_read_at
            FROM documents
            ORDER BY COALESCE(last_read_at, created_at) DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Please upload PDF, TXT, or EPUB.",
        )

    doc_id = str(uuid.uuid4())
    safe_name = f"{doc_id}{ext}"
    dest_path = UPLOADS_DIR / safe_name

    with dest_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        title, pages, total_words = parse_document(dest_path, ext)
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Failed to parse document: {exc}")

    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO documents (
                id, title, filename, file_type, file_path,
                total_pages, total_words, last_page, scroll_position,
                completed, created_at, last_read_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0.0, 0, ?, ?)
            """,
            (doc_id, title, file.filename, ext.lstrip("."), str(dest_path), len(pages), total_words, now, now),
        )
        conn.executemany(
            "INSERT INTO document_pages (document_id, page_number, content) VALUES (?, ?, ?)",
            [(doc_id, idx + 1, content) for idx, content in enumerate(pages)],
        )

    return {
        "id": doc_id,
        "title": title,
        "filename": file.filename,
        "file_type": ext.lstrip("."),
        "total_pages": len(pages),
        "total_words": total_words,
        "last_page": 1,
        "scroll_position": 0.0,
        "completed": 0,
        "created_at": now,
        "last_read_at": now,
    }


@router.get("/{doc_id}")
def get_document(doc_id: str):
    with db_session() as conn:
        doc = conn.execute(
            """
            SELECT id, title, filename, file_type, total_pages, total_words,
                   last_page, scroll_position, completed, created_at, last_read_at
            FROM documents WHERE id = ?
            """,
            (doc_id,),
        ).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found.")

        bookmarks = conn.execute(
            "SELECT * FROM bookmarks WHERE document_id = ? ORDER BY page_number, paragraph_index",
            (doc_id,),
        ).fetchall()
        highlights = conn.execute(
            "SELECT * FROM highlights WHERE document_id = ? ORDER BY page_number, paragraph_index, word_start",
            (doc_id,),
        ).fetchall()

    result = dict(doc)
    result["bookmarks"] = [dict(b) for b in bookmarks]
    result["highlights"] = [dict(h) for h in highlights]
    return result


@router.get("/{doc_id}/page/{page_number}")
def get_document_page(doc_id: str, page_number: int):
    with db_session() as conn:
        doc = conn.execute("SELECT total_pages FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found.")
        page = conn.execute(
            "SELECT page_number, content FROM document_pages WHERE document_id = ? AND page_number = ?",
            (doc_id, page_number),
        ).fetchone()
        if not page:
            raise HTTPException(status_code=404, detail="Page not found.")
        bookmarks = conn.execute(
            "SELECT * FROM bookmarks WHERE document_id = ? AND page_number = ?",
            (doc_id, page_number),
        ).fetchall()
        highlights = conn.execute(
            "SELECT * FROM highlights WHERE document_id = ? AND page_number = ?",
            (doc_id, page_number),
        ).fetchall()

    return {
        "document_id": doc_id,
        "page_number": page["page_number"],
        "total_pages": doc["total_pages"],
        "content": page["content"],
        "bookmarks": [dict(b) for b in bookmarks],
        "highlights": [dict(h) for h in highlights],
    }


@router.patch("/{doc_id}/progress")
def update_progress(doc_id: str, body: ProgressUpdate):
    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        doc = conn.execute("SELECT total_pages, completed FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found.")
        clamped_page = max(1, min(body.last_page, doc["total_pages"]))
        is_completed = int(body.completed) if body.completed is not None else int(
            doc["completed"] or clamped_page >= doc["total_pages"]
        )
        conn.execute(
            """
            UPDATE documents
            SET last_page = ?, scroll_position = ?, completed = ?, last_read_at = ?
            WHERE id = ?
            """,
            (clamped_page, body.scroll_position, is_completed, now, doc_id),
        )
    return {
        "id": doc_id,
        "last_page": clamped_page,
        "scroll_position": body.scroll_position,
        "completed": is_completed,
        "last_read_at": now,
    }


@router.post("/{doc_id}/bookmarks")
def create_bookmark(doc_id: str, body: BookmarkCreate):
    bm_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        if not conn.execute("SELECT 1 FROM documents WHERE id = ?", (doc_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Document not found.")
        conn.execute(
            """
            INSERT INTO bookmarks (id, document_id, page_number, paragraph_index, excerpt, note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (bm_id, doc_id, body.page_number, body.paragraph_index, body.excerpt[:240], body.note, now),
        )
    return {
        "id": bm_id,
        "document_id": doc_id,
        "page_number": body.page_number,
        "paragraph_index": body.paragraph_index,
        "excerpt": body.excerpt[:240],
        "note": body.note,
        "created_at": now,
    }


@router.delete("/{doc_id}/bookmarks/{bookmark_id}")
def delete_bookmark(doc_id: str, bookmark_id: str):
    with db_session() as conn:
        conn.execute("DELETE FROM bookmarks WHERE id = ? AND document_id = ?", (bookmark_id, doc_id))
    return {"deleted": True}


@router.post("/{doc_id}/highlights")
def create_highlight(doc_id: str, body: HighlightCreate):
    hl_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    with db_session() as conn:
        if not conn.execute("SELECT 1 FROM documents WHERE id = ?", (doc_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Document not found.")
        conn.execute(
            """
            INSERT INTO highlights (id, document_id, page_number, paragraph_index, word_start, word_end, selected_text, color, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                hl_id,
                doc_id,
                body.page_number,
                body.paragraph_index,
                body.word_start,
                body.word_end,
                body.selected_text,
                body.color,
                now,
            ),
        )
    return {
        "id": hl_id,
        "document_id": doc_id,
        "page_number": body.page_number,
        "paragraph_index": body.paragraph_index,
        "word_start": body.word_start,
        "word_end": body.word_end,
        "selected_text": body.selected_text,
        "color": body.color,
        "created_at": now,
    }


@router.delete("/{doc_id}/highlights/{highlight_id}")
def delete_highlight(doc_id: str, highlight_id: str):
    with db_session() as conn:
        conn.execute("DELETE FROM highlights WHERE id = ? AND document_id = ?", (highlight_id, doc_id))
    return {"deleted": True}


@router.get("/{doc_id}/search")
def search_document(doc_id: str, q: str = Query(..., min_length=1)):
    query_lower = q.strip().lower()
    with db_session() as conn:
        pages = conn.execute(
            "SELECT page_number, content FROM document_pages WHERE document_id = ? ORDER BY page_number",
            (doc_id,),
        ).fetchall()

    matches = []
    for row in pages:
        content = row["content"]
        idx = content.lower().find(query_lower)
        if idx != -1:
            start = max(0, idx - 60)
            end = min(len(content), idx + len(q) + 80)
            snippet = ("..." if start > 0 else "") + content[start:end].replace("\n", " ") + ("..." if end < len(content) else "")
            matches.append({"page_number": row["page_number"], "snippet": snippet})
    return {"query": q, "matches": matches[:50]}


@router.delete("/{doc_id}")
def delete_document(doc_id: str):
    with db_session() as conn:
        row = conn.execute("SELECT file_path FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Document not found.")
        conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))

    file_path = Path(row["file_path"])
    file_path.unlink(missing_ok=True)
    return {"deleted": True, "id": doc_id}
