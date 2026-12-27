from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from ..services.tts_service import get_cached_audio_path, synthesize_speech

router = APIRouter(prefix="/api/tts", tags=["tts"])


class TTSRequest(BaseModel):
    text: str
    accent: str = "us"
    speed: float = 1.0


@router.post("")
async def generate_tts(body: TTSRequest):
    try:
        return await synthesize_speech(body.text, accent=body.accent, speed=body.speed)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"TTS unavailable: {exc}")


@router.get("/audio/{cache_key}")
def get_tts_audio(cache_key: str):
    path = get_cached_audio_path(cache_key)
    if not path:
        raise HTTPException(status_code=404, detail="Audio clip not found.")
    return FileResponse(path, media_type="audio/mpeg")
