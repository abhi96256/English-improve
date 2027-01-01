from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..services.dictionary_service import lookup_word

router = APIRouter(prefix="/api/dictionary", tags=["dictionary"])


@router.get("/{word}")
async def get_word_definition(word: str, context: str = Query("")):
    try:
        return await lookup_word(word, context_sentence=context)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Dictionary lookup failed: {exc}")
