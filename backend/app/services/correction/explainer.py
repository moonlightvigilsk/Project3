"""Explain the corrections through an external chat-completions API.

This is a placeholder integration: it targets an OpenAI-compatible `/chat/completions` endpoint
and does nothing until a real key is set. To enable it, put your key in `backend/.env`:

    EXPLAIN_API_KEY="sk-..."

`EXPLAIN_API_URL` and `EXPLAIN_MODEL` can point it at any compatible provider.
"""
import json
import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

# Default value of EXPLAIN_API_KEY. While the key is this value (or empty) no request is sent.
API_KEY_PLACEHOLDER = "YOUR_API_KEY_HERE"
REQUEST_TIMEOUT_SECONDS = 30.0

SYSTEM_PROMPT = (
    "You are a French teacher. You receive pairs of a learner's French sentence and its corrected "
    "version. For each pair that differs, explain every change in simple English: name the "
    "grammar point (for example agreement, verb conjugation, preposition, spelling) and say why "
    "the correction is right. Answer with a single JSON object and nothing else, in this shape: "
    '{"explanations": [{"index": 0, "original": "...", "corrected": "...", "explanation": "..."}]}. '
    "`index` is the position of the pair in the input list."
)


@dataclass
class ChangeExplanation:
    original: str
    corrected: str
    explanation: str


@dataclass
class ExplanationOutcome:
    # "ok" | "not_configured" | "error"
    status: str
    explanations: List[ChangeExplanation] = field(default_factory=list)
    error: Optional[str] = None


def explainer_configured(settings: Optional[Settings] = None) -> bool:
    key = (settings or get_settings()).explain_api_key.strip()
    return bool(key) and key != API_KEY_PLACEHOLDER


async def _post_chat(settings: Settings, pairs: List[Tuple[str, str]]) -> Dict[str, Any]:
    """Send the request. Kept separate so tests can replace it (tests never use the network)."""
    user_payload = [{"index": i, "original": o, "corrected": c} for i, (o, c) in enumerate(pairs)]
    body = {
        "model": settings.explain_model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": json.dumps(user_payload, ensure_ascii=False)},
        ],
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
    }
    headers = {"Authorization": f"Bearer {settings.explain_api_key}"}
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS) as client:
        response = await client.post(settings.explain_api_url, json=body, headers=headers)
        response.raise_for_status()
        return response.json()


def _parse(data: Dict[str, Any], pairs: List[Tuple[str, str]]) -> List[ChangeExplanation]:
    content = data["choices"][0]["message"]["content"]
    items = json.loads(content).get("explanations", [])
    out: List[ChangeExplanation] = []
    for item in items:
        index = item.get("index")
        text = str(item.get("explanation", "")).strip()
        if not text:
            continue
        # Trust our own pair over what the model echoes back, when the index is valid.
        if isinstance(index, int) and 0 <= index < len(pairs):
            original, corrected = pairs[index]
        else:
            original, corrected = str(item.get("original", "")), str(item.get("corrected", ""))
        out.append(ChangeExplanation(original=original, corrected=corrected, explanation=text))
    return out


async def explain_changes(
    pairs: List[Tuple[str, str]], settings: Optional[Settings] = None
) -> ExplanationOutcome:
    """Explain (original, corrected) pairs. Only pairs that differ are worth sending."""
    settings = settings or get_settings()
    pairs = [(o, c) for o, c in pairs if o.strip() != c.strip()]
    if not explainer_configured(settings):
        return ExplanationOutcome(status="not_configured")
    if not pairs:
        return ExplanationOutcome(status="ok")
    try:
        data = await _post_chat(settings, pairs)
        return ExplanationOutcome(status="ok", explanations=_parse(data, pairs))
    except Exception as exc:
        # Never log or return the request (it carries the key in a header); the type is enough.
        logger.warning("Explanation request failed: %s", type(exc).__name__)
        return ExplanationOutcome(status="error", error=f"Explanation API call failed ({type(exc).__name__}).")
