from __future__ import annotations

import re
from pathlib import Path
from typing import List, Tuple

import fitz  # PyMuPDF
from bs4 import BeautifulSoup
from ebooklib import ITEM_DOCUMENT, epub


def _clean_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _paginate_paragraphs(paragraphs: List[str], target_words_per_page: int = 320) -> List[str]:
    pages: List[str] = []
    current_paras: List[str] = []
    current_words = 0

    for para in paragraphs:
        p = para.strip()
        if not p:
            continue
        words_in_para = len(p.split())
        if current_paras and current_words + words_in_para > target_words_per_page:
            pages.append("\n\n".join(current_paras))
            current_paras = [p]
            current_words = words_in_para
        else:
            current_paras.append(p)
            current_words += words_in_para

    if current_paras:
        pages.append("\n\n".join(current_paras))

    return pages or ["(Empty document)"]


def parse_txt(file_path: Path) -> Tuple[str, List[str]]:
    raw = file_path.read_text(encoding="utf-8", errors="replace")
    cleaned = _clean_text(raw)
    paragraphs = [p.strip() for p in cleaned.split("\n\n") if p.strip()]
    pages = _paginate_paragraphs(paragraphs)
    title = file_path.stem.replace("_", " ").replace("-", " ").strip() or "Untitled Document"
    return title, pages


def parse_pdf(file_path: Path) -> Tuple[str, List[str]]:
    doc = fitz.open(str(file_path))
    pages: List[str] = []
    title = (doc.metadata or {}).get("title") or ""

    for page in doc:
        text = page.get_text("text")
        cleaned = _clean_text(text)
        if cleaned:
            # Normalize single line breaks inside PDF paragraphs into spaces while keeping double newlines
            paras = []
            for block in cleaned.split("\n\n"):
                joined = " ".join(line.strip() for line in block.splitlines() if line.strip())
                if joined:
                    paras.append(joined)
            pages.append("\n\n".join(paras))

    doc.close()
    if not pages:
        pages = ["(No extractable text found in this PDF.)"]
    clean_title = title.strip() or file_path.stem.replace("_", " ").replace("-", " ").strip() or "Untitled PDF"
    return clean_title, pages


def parse_epub(file_path: Path) -> Tuple[str, List[str]]:
    book = epub.read_epub(str(file_path))
    title_meta = book.get_metadata("DC", "title")
    title = title_meta[0][0] if title_meta and title_meta[0] else ""

    paragraphs: List[str] = []
    for item in book.get_items_of_type(ITEM_DOCUMENT):
        soup = BeautifulSoup(item.get_content(), "html.parser")
        for tag in soup(["script", "style"]):
            tag.decompose()
        blocks = soup.find_all(["h1", "h2", "h3", "h4", "p", "li", "blockquote"])
        if blocks:
            for b in blocks:
                txt = _clean_text(b.get_text(" ", strip=True))
                if txt:
                    paragraphs.append(txt)
        else:
            txt = _clean_text(soup.get_text("\n", strip=True))
            if txt:
                paragraphs.extend([p.strip() for p in txt.split("\n") if p.strip()])

    pages = _paginate_paragraphs(paragraphs)
    clean_title = str(title).strip() or file_path.stem.replace("_", " ").replace("-", " ").strip() or "Untitled EPUB"
    return clean_title, pages


def parse_document(file_path: Path, file_type: str) -> Tuple[str, List[str], int]:
    ext = file_type.lower().lstrip(".")
    if ext == "pdf":
        title, pages = parse_pdf(file_path)
    elif ext == "epub":
        title, pages = parse_epub(file_path)
    elif ext == "txt":
        title, pages = parse_txt(file_path)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")

    total_words = sum(len(p.split()) for p in pages)
    return title, pages, total_words
