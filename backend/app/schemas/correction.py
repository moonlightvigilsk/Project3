from typing import List, Literal, Optional
from pydantic import BaseModel, Field
from app.services.spacy_engine.diff import DiffToken


class CorrectionRequest(BaseModel):
    """Payload for POST /api/correction/correct."""

    text: str = Field(..., min_length=1, max_length=5000)
    # Also ask the external API to explain each change (needs EXPLAIN_API_KEY).
    explain: bool = False


class SentenceCorrectionOut(BaseModel):
    original: str
    corrected: str
    changed: bool
    diff_tokens: List[DiffToken] = Field(default_factory=list)


class ChangeExplanationOut(BaseModel):
    original: str
    corrected: str
    explanation: str


class CorrectionResponse(BaseModel):
    original_text: str
    corrected_text: str
    sentences: List[SentenceCorrectionOut]
    model: str
    explanation_status: Literal["not_requested", "not_configured", "ok", "error"] = "not_requested"
    explanations: List[ChangeExplanationOut] = Field(default_factory=list)
    explanation_error: Optional[str] = None
