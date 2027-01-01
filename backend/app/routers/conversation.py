from __future__ import annotations

import random
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..services.conversation_service import (
    RANDOM_QUESTIONS,
    SCENARIOS,
    process_conversation_turn,
    translate_forgotten_word,
)

router = APIRouter(prefix="/api/conversation", tags=["conversation"])


class ConversationTurnRequest(BaseModel):
    user_text: str
    scenario: str = "daily"
    turn_index: int = 0
    last_ai_question: str = ""


@router.get("/scenarios")
def list_scenarios():
    return [
        {
            "id": sid,
            "title": info["title"],
            "coach_name": info["coach_name"],
            "role": info["role"],
            "opening": info["opening"],
        }
        for sid, info in SCENARIOS.items()
    ]


@router.get("/word-help")
async def word_help(q: str):
    try:
        return await translate_forgotten_word(q)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/random-prompt")
def get_random_prompt():
    return {"question": random.choice(RANDOM_QUESTIONS)}


@router.post("/turn")
async def conversation_turn(body: ConversationTurnRequest):
    try:
        return await process_conversation_turn(
            user_text=body.user_text,
            scenario_id=body.scenario,
            turn_index=body.turn_index,
            last_ai_question=body.last_ai_question,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
