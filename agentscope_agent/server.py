# -*- coding: utf-8 -*-
"""FastAPI server exposing the AgentScope 2.x Nova voice shopping agent."""
import hmac
import logging
import os
from typing import Any

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .agent import NOVA_GREETING, NovaVoiceService
from .catalog import get_product_by_id
from .config import (
    ALLOWED_ORIGIN,
    GEMINI_API_KEY,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ecity.nova.server")

app = FastAPI(title="Ecity UAE Nova — AgentScope Voice Agent", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[ALLOWED_ORIGIN, "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

service = NovaVoiceService()
MAX_AUDIO_BYTES = 10 * 1024 * 1024
_greeting_audio_cache: tuple[str, str] | None = None


@app.on_event("startup")
async def warm_greeting_tts_cache() -> None:
    """Pre-synthesize NOVA_GREETING audio once at startup for instant playback."""
    global _greeting_audio_cache
    if not GEMINI_API_KEY:
        return
    try:
        b64, mime = await service.synthesize_speech(NOVA_GREETING)
        if b64 and mime:
            _greeting_audio_cache = (b64, mime)
            logger.info("Cached NOVA_GREETING TTS audio in memory.")
    except Exception as exc:
        logger.warning("Greeting TTS warmup skipped: %s", type(exc).__name__)


def require_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
    """When AGENTSCOPE_INTERNAL_TOKEN is set, require callers to present it."""
    expected = os.getenv("AGENTSCOPE_INTERNAL_TOKEN", "").strip()
    if not expected:
        return
    if not x_internal_token or not hmac.compare_digest(x_internal_token, expected):
        raise HTTPException(status_code=401, detail="Unauthorized.")


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    session_id: str = Field(
        default="default",
        pattern=r"^[a-zA-Z0-9_-]{4,64}$",
    )
    cart: list[dict[str, Any]] = Field(default_factory=list, max_length=30)
    ui_context: dict[str, Any] | None = None
    with_audio: bool = True


class ContextSyncRequest(BaseModel):
    session_id: str = Field(
        default="default",
        pattern=r"^[a-zA-Z0-9_-]{4,64}$",
    )
    ui_context: dict[str, Any] = Field(default_factory=dict)


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=800)


class ResetRequest(BaseModel):
    session_id: str = Field(
        default="default",
        pattern=r"^[a-zA-Z0-9_-]{4,64}$",
    )


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"ok": True}


@app.post("/api/chat", dependencies=[Depends(require_internal_token)])
async def chat(req: ChatRequest) -> dict[str, Any]:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="Voice assistant is not configured.")
    try:
        # Always look up authoritative product names/prices from SQLite to prevent
        # prompt injection or price spoofing via client-supplied cart payloads.
        safe_cart: list[dict[str, Any]] = []
        for item in req.cart[:30]:
            pid = str(item.get("id", "")).strip()
            qty_raw = item.get("quantity", 1)
            try:
                qty = max(1, min(int(qty_raw), 20))
            except (TypeError, ValueError):
                continue
            product = get_product_by_id(pid) if pid else None
            if product:
                safe_cart.append(
                    {
                        "id": product["id"],
                        "name": product["name"],
                        "priceAed": product["priceAed"],
                        "quantity": qty,
                    }
                )

        session = service.get_session(req.session_id)
        reply_text, actions = await session.chat(
            user_text=req.message,
            cart_snapshot=safe_cart,
            ui_context=req.ui_context,
        )
        audio_b64 = None
        audio_mime = None
        if req.with_audio:
            audio_b64, audio_mime = await service.synthesize_speech(reply_text)

        return {
            "reply": reply_text,
            "actions": actions,
            "audioBase64": audio_b64,
            "audioMimeType": audio_mime,
        }
    except Exception as exc:
        logger.error("Chat turn failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=500,
            detail="Sorry, I ran into a quick hiccup. Could you try saying that again?",
        )


@app.post("/api/tts", dependencies=[Depends(require_internal_token)])
async def tts(req: TTSRequest) -> dict[str, Any]:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="Voice synthesis is not configured.")
    if _greeting_audio_cache and req.text.strip() == NOVA_GREETING.strip():
        return {
            "audioBase64": _greeting_audio_cache[0],
            "audioMimeType": _greeting_audio_cache[1],
        }
    audio_b64, audio_mime = await service.synthesize_speech(req.text)
    if not audio_b64:
        raise HTTPException(status_code=502, detail="Unable to synthesize speech right now.")
    return {"audioBase64": audio_b64, "audioMimeType": audio_mime}


@app.post("/api/transcribe", dependencies=[Depends(require_internal_token)])
async def transcribe(
    audio: UploadFile = File(...),
    mime_type: str = Form(default="audio/webm"),
) -> dict[str, Any]:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="Speech transcription is not configured.")
    try:
        # Read at most MAX_AUDIO_BYTES + 1 to avoid buffering unbounded uploads in memory
        data = await audio.read(MAX_AUDIO_BYTES + 1)
        if len(data) > MAX_AUDIO_BYTES:
            raise HTTPException(status_code=413, detail="Audio clip too large.")
        content_type = (audio.content_type or mime_type or "audio/webm").split(";")[0].strip()
        if not content_type.startswith("audio/"):
            raise HTTPException(status_code=400, detail="Invalid audio format.")
        text = await service.transcribe_audio(data, content_type)
        return {"text": text}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Transcription failed: %s", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Unable to transcribe audio.")


@app.post("/api/session/context", dependencies=[Depends(require_internal_token)])
async def sync_context(req: ContextSyncRequest) -> dict[str, Any]:
    session = service.get_session(req.session_id)
    session.update_ui_context(req.ui_context)
    return {"ok": True}


@app.post("/api/session/reset", dependencies=[Depends(require_internal_token)])
async def reset(req: ResetRequest) -> dict[str, Any]:
    service.reset_session(req.session_id)
    return {"ok": True}
