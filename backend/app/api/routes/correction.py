from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.schemas.correction import (
    ChangeExplanationOut,
    CorrectionRequest,
    CorrectionResponse,
    SentenceCorrectionOut,
)
from app.services.correction import (
    CorrectionUnavailableError,
    correct_text,
    explain_changes,
)
from app.services.spacy_engine.diff import compute_sentence_diff

router = APIRouter(prefix="/correction", tags=["Correction"])


@router.post("/correct", response_model=CorrectionResponse)
async def correct(request: CorrectionRequest) -> CorrectionResponse:
    """Correct French text with a pretrained model, optionally explaining each change.

    503 when the model cannot be used (optional packages not installed, or it failed to load).
    Explanations come from an external API: with no key configured the corrections are still
    returned and `explanation_status` is `not_configured`.
    """
    try:
        # Model inference is CPU-bound and blocking; keep the event loop free.
        corrections = await run_in_threadpool(correct_text, request.text)
    except CorrectionUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    sentences = [
        SentenceCorrectionOut(
            original=c.original,
            corrected=c.corrected,
            changed=c.changed,
            diff_tokens=compute_sentence_diff(c.original, c.corrected),
        )
        for c in corrections
    ]

    response = CorrectionResponse(
        original_text=request.text,
        corrected_text=" ".join(c.corrected for c in corrections),
        sentences=sentences,
        model=get_settings().correction_model,
    )

    if request.explain:
        outcome = await explain_changes([(c.original, c.corrected) for c in corrections])
        response.explanation_status = outcome.status  # type: ignore[assignment]
        response.explanations = [
            ChangeExplanationOut(original=e.original, corrected=e.corrected, explanation=e.explanation)
            for e in outcome.explanations
        ]
        response.explanation_error = outcome.error
    return response
