# -*- coding: utf-8 -*-
"""Configuration loader for the Ecity UAE AgentScope voice assistant."""
from pathlib import Path
import os
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

# Load .env.local from the Next.js project root if present
load_dotenv(PROJECT_ROOT / ".env.local")
load_dotenv(PROJECT_ROOT / ".env")

GEMINI_API_KEY: str = (
    os.getenv("GEMINI_API_KEY") or os.getenv("VOICE_API_KEY") or ""
).strip()

# Verified working models on the configured Gemini API key (see AgentScope model cards)
AGENTSCOPE_CHAT_MODEL: str = os.getenv("AGENTSCOPE_CHAT_MODEL", "gemini-3.5-flash-lite")
AGENTSCOPE_TTS_MODEL: str = os.getenv("AGENTSCOPE_TTS_MODEL", "gemini-3.8-flash-lite-tts")
AGENTSCOPE_TTS_VOICE: str = os.getenv("AGENTSCOPE_TTS_VOICE", "Aoede")
AGENTSCOPE_TTS_STYLE: str = os.getenv(
    "AGENTSCOPE_TTS_STYLE",
    "warm, sweet, natural, expressive human-like female voice assistant, fluent bilingual English and Hindi, smooth conversational cadence with no robotic pauses",
)
AGENTSCOPE_TRANSCRIBE_MODEL: str = os.getenv(
    "AGENTSCOPE_TRANSCRIBE_MODEL", "gemini-3.5-flash-lite"
)

ALLOWED_ORIGIN: str = os.getenv("ALLOWED_ORIGIN", "http://localhost:3000")
PRODUCTS_PATH: Path = PROJECT_ROOT / "data" / "products.json"
HOST: str = os.getenv("AGENTSCOPE_HOST", "127.0.0.1")
PORT: int = int(os.getenv("AGENTSCOPE_PORT", "8000"))
