"""French text correction with a pretrained sequence-to-sequence model.

The default model is a flan-t5-large fine-tuned on a French paraphrase dataset
(https://huggingface.co/CATIE-AQ/french_paraphrase_flan-t5-large). It is a paraphrase model, not a
grammar-correction model: it can reword a sentence that was already correct. Set CORRECTION_MODEL
(and CORRECTION_PROMPT_PREFIX if the model needs a task prefix) to use another seq2seq model.

`torch` and `transformers` are an optional extra (`uv sync --extra correction`). Nothing is
imported or downloaded until the first correction is requested.
"""
import logging
import threading
from dataclasses import dataclass
from typing import Any, List, Optional, Tuple

from app.core.config import get_settings
from app.services.spacy_engine.engine import get_grammar_engine

logger = logging.getLogger(__name__)

MAX_INPUT_TOKENS = 128
MAX_NEW_TOKENS = 128
NUM_BEAMS = 4


class CorrectionUnavailableError(RuntimeError):
    """The correction model cannot be used (missing optional packages or model load failure)."""


@dataclass
class SentenceCorrection:
    original: str
    corrected: str

    @property
    def changed(self) -> bool:
        return self.original.strip() != self.corrected.strip()


_lock = threading.Lock()
_loaded: Optional[Tuple[Any, Any, str]] = None  # (tokenizer, model, model_name)


def _load(model_name: str) -> Tuple[Any, Any]:
    """Load (once) and return (tokenizer, model). Raises CorrectionUnavailableError."""
    global _loaded
    with _lock:
        if _loaded is not None and _loaded[2] == model_name:
            return _loaded[0], _loaded[1]
        try:
            from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
        except ImportError as exc:
            raise CorrectionUnavailableError(
                "Text correction needs the optional packages torch and transformers. "
                "Install them with: cd backend && uv sync --extra correction"
            ) from exc
        try:
            logger.info("Loading correction model %s", model_name)
            tokenizer = AutoTokenizer.from_pretrained(model_name)
            model = AutoModelForSeq2SeqLM.from_pretrained(model_name)
            model.eval()
        except Exception as exc:  # network, disk, incompatible weights...
            raise CorrectionUnavailableError(
                f"Could not load the correction model '{model_name}': {exc}"
            ) from exc
        _loaded = (tokenizer, model, model_name)
        return tokenizer, model


def _generate(sentences: List[str], model_name: str) -> List[str]:
    """Run the model on a batch of sentences. Kept separate so tests can replace it."""
    tokenizer, model = _load(model_name)  # raises CorrectionUnavailableError if torch is missing
    import torch

    batch = tokenizer(
        [get_settings().correction_prompt_prefix + s for s in sentences],
        return_tensors="pt",
        padding=True,
        truncation=True,
        max_length=MAX_INPUT_TOKENS,
    )
    with torch.inference_mode():
        output = model.generate(**batch, max_new_tokens=MAX_NEW_TOKENS, num_beams=NUM_BEAMS)
    return [t.strip() for t in tokenizer.batch_decode(output, skip_special_tokens=True)]


def split_sentences(text: str) -> List[str]:
    """Sentence split with the French spaCy pipeline already used by the grammar engine."""
    return get_grammar_engine().segment_into_sentences(text)


def correct_text(text: str) -> List[SentenceCorrection]:
    """Correct `text` sentence by sentence (the model was trained on single sentences)."""
    sentences = split_sentences(text)
    if not sentences:
        return []
    corrected = _generate(sentences, get_settings().correction_model)
    results: List[SentenceCorrection] = []
    for original, fixed in zip(sentences, corrected):
        # An empty generation would erase the sentence; keep the original instead.
        fixed = fixed or original
        results.append(
            SentenceCorrection(original=original, corrected=fixed)
        )
    return results
