from functools import lru_cache
from pathlib import Path
from typing import List, Literal, Union
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import json

# backend/data: where the caches go when the backend runs from the repo.
DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"


class Settings(BaseSettings):
    """Application settings loaded from environment or .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Language Learning Tool"
    environment: str = "development"
    debug: bool = True

    # Database
    database_url: str = "sqlite:///./language_tool.db"

    # Folder of the caches (NLP analyses, dictionary look-ups); empty = DEFAULT_DATA_DIR. The desktop
    # app sets DATA_DIR to its data folder (US-26): from backend.exe the default is PyInstaller's
    # temporary folder, emptied when the app closes.
    data_dir: str = ""

    # LLM Provider selection
    llm_provider: Literal["mock", "openai", "gemini", "ollama"] = "mock"

    # OpenAI-compatible settings
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    # Gemini settings
    gemini_api_key: str = ""
    gemini_model: str = "gemini-1.5-flash"

    # Ollama settings
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    # Text correction (POST /api/correction/correct): pretrained seq2seq model, needs the optional
    # extra `uv sync --extra correction`. Downloaded from Hugging Face on first use (~3 GB).
    correction_model: str = "CATIE-AQ/french_paraphrase_flan-t5-large"
    # Text put before every sentence; the model card of the current model documents none.
    correction_prompt_prefix: str = ""

    # Explanation of the corrections through an OpenAI-compatible chat-completions API.
    # Placeholder: no request is sent until a real key replaces the value below.
    explain_api_key: str = "YOUR_API_KEY_HERE"
    explain_api_url: str = "https://api.openai.com/v1/chat/completions"
    explain_model: str = "gpt-4o-mini"

    # CORS origins
    # Frontend dev server; windows of the desktop app (release, `tauri dev`), so a backend started
    # by hand on port 8000 also serves the app's notebook sync (US-25).
    cors_origins: Union[List[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://tauri.localhost",
        "http://localhost:1420",
    ]
    # Browser extension pages (US-17): chrome-extension://<id>, moz-extension://<uuid>.
    # Empty string disables it.
    cors_origin_regex: str = r"^(chrome|moz)-extension://[A-Za-z0-9-]+$"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Union[List[str], str]) -> List[str]:
        if isinstance(value, str):
            value = value.strip()
            if value.startswith("[") and value.endswith("]"):
                try:
                    return json.loads(value)
                except json.JSONDecodeError:
                    pass
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


    @property
    def resolved_data_dir(self) -> Path:
        return Path(self.data_dir) if self.data_dir else DEFAULT_DATA_DIR


@lru_cache
def get_settings() -> Settings:
    return Settings()
