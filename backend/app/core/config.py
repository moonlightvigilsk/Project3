from functools import lru_cache
from typing import List, Literal, Union
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import json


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


@lru_cache
def get_settings() -> Settings:
    return Settings()
