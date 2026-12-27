from __future__ import annotations

from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from ..database import db_session

router = APIRouter(prefix="/api/settings", tags=["settings"])


class SettingsUpdate(BaseModel):
    preferred_accent: Optional[str] = None
    tts_speed: Optional[float] = None
    font_size: Optional[int] = None
    line_spacing: Optional[float] = None
    theme: Optional[str] = None
    daily_goal_minutes: Optional[int] = None


@router.get("")
def get_settings():
    with db_session() as conn:
        row = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()
    return dict(row)


@router.patch("")
def update_settings(body: SettingsUpdate):
    with db_session() as conn:
        current = dict(conn.execute("SELECT * FROM settings WHERE id = 1").fetchone())
        updated = {
            "preferred_accent": body.preferred_accent if body.preferred_accent in {"us", "uk"} else current["preferred_accent"],
            "tts_speed": body.tts_speed if body.tts_speed is not None else current["tts_speed"],
            "font_size": body.font_size if body.font_size is not None else current["font_size"],
            "line_spacing": body.line_spacing if body.line_spacing is not None else current["line_spacing"],
            "theme": body.theme if body.theme in {"light", "dark", "eye"} else current["theme"],
            "daily_goal_minutes": body.daily_goal_minutes if body.daily_goal_minutes is not None else current["daily_goal_minutes"],
        }
        conn.execute(
            """
            UPDATE settings
            SET preferred_accent = ?, tts_speed = ?, font_size = ?,
                line_spacing = ?, theme = ?, daily_goal_minutes = ?
            WHERE id = 1
            """,
            (
                updated["preferred_accent"],
                updated["tts_speed"],
                updated["font_size"],
                updated["line_spacing"],
                updated["theme"],
                updated["daily_goal_minutes"],
            ),
        )
    return updated
