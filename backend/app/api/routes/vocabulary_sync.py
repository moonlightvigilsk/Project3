"""Vocabulary sync (US-25): the extension and the desktop app keep the same notebook through
the backend bundled with the desktop app.

GET  /api/vocabulary/sync  → {rev, entries, deleted}
PUT  /api/vocabulary/sync  ← {base_rev, entries, deleted} → {rev}; 409 when base_rev is not the
                              current revision (another client wrote: read again, merge, retry).

`entries` are `VocabEntry` objects (packages/core/src/types), kept as sent. `deleted` maps the id
of a removed word to the time it was removed (epoch ms), so a removal reaches the other client
instead of the word coming back. The merge itself runs in the clients
(packages/core/src/vocabulary/sync.ts); the server stores the merged state.

Saved words also go to `vocabulary_items` (the reader's notebook: /api/vocabulary, status map,
CSV), with the field mapping of `toBackendVocabulary()` in packages/core/src/vocabulary/model.ts.
"""

import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StrictInt, field_validator
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.vocabulary import VocabularyItem
from app.models.vocabulary_sync import VocabSyncEntry, VocabSyncMeta

router = APIRouter(prefix="/vocabulary/sync", tags=["Vocabulary sync"])


class SyncState(BaseModel):
    rev: int
    entries: List[Dict[str, Any]]
    deleted: Dict[str, int]


class SyncWrite(BaseModel):
    base_rev: int = Field(..., ge=0)
    entries: List[Dict[str, Any]]
    deleted: Dict[str, StrictInt]

    @field_validator("entries")
    @classmethod
    def check_entries(cls, entries: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        seen = set()
        for e in entries:
            entry_id = e.get("id")
            if not isinstance(entry_id, str) or not entry_id:
                raise ValueError("every entry needs a string id")
            updated = e.get("updatedAt")
            if not isinstance(updated, int) or isinstance(updated, bool):
                raise ValueError(f"entry {entry_id!r}: updatedAt must be an integer (epoch ms)")
            if entry_id in seen:
                raise ValueError(f"entry {entry_id!r} appears twice")
            seen.add(entry_id)
        return entries


class SyncWritten(BaseModel):
    rev: int


def _claim_revision(db: Session, base_rev: int) -> Optional[int]:
    """Moves the revision from `base_rev` to the next one, or returns None (and the transaction
    is rolled back) when it is not `base_rev`. One UPDATE … WHERE rev = base_rev: SQLite runs
    writes one at a time, so of two writes based on the same revision only the first passes,
    even when FastAPI runs them in parallel threads.
    """
    if db.get(VocabSyncMeta, 1) is None:
        try:
            db.add(VocabSyncMeta(id=1, rev=0))
            db.commit()
        except IntegrityError:  # created by a parallel request
            db.rollback()
    claimed = db.execute(
        update(VocabSyncMeta)
        .where(VocabSyncMeta.id == 1, VocabSyncMeta.rev == base_rev)
        .values(rev=VocabSyncMeta.rev + 1)
    )
    if claimed.rowcount != 1:
        db.rollback()
        return None
    return base_rev + 1


@router.get("", response_model=SyncState)
def read_state(db: Session = Depends(get_db)) -> SyncState:
    rows = db.query(VocabSyncEntry).order_by(VocabSyncEntry.id).all()
    meta = db.get(VocabSyncMeta, 1)
    return SyncState(
        rev=meta.rev if meta else 0,
        entries=[json.loads(r.payload) for r in rows if r.payload is not None],
        deleted={r.id: r.deleted_at for r in rows if r.payload is None and r.deleted_at is not None},
    )


def _reader_row(db: Session, row: VocabSyncEntry, entry: Optional[Dict[str, Any]]) -> None:
    """Keeps the reader's notebook (`vocabulary_items`) in step with one synced word."""
    item = db.get(VocabularyItem, row.item_id) if row.item_id else None
    if entry is None or not entry.get("saved"):
        # Removed, or kept only to silence spelling: drop the row only if sync created it.
        if item is not None:
            db.delete(item)
        row.item_id = None
        return
    lemma = str(entry.get("lemma") or entry["id"]).strip().lower()
    if item is None:
        # A word the reader already has (no document): update that row, but it stays the reader's.
        existing = (
            db.query(VocabularyItem)
            .filter(VocabularyItem.lemma == lemma, VocabularyItem.document_id.is_(None))
            .first()
        )
        if existing is None:
            item = VocabularyItem(lemma=lemma, occurrences=1, definition_source="wiktionary")
            db.add(item)
            db.flush()
            row.item_id = item.id
        else:
            item = existing
    item.lemma = lemma
    item.surface_form = entry.get("word")
    item.pos = entry.get("pos")
    definitions = [d for d in entry.get("definitions") or [] if isinstance(d, str)]
    item.definition = "; ".join(definitions) or None
    status = entry.get("status")
    item.status = status if status in ("new", "learning", "known") else "new"
    item.context_sentence = entry.get("contextSentence")
    # The word's own time, as toBackendVocabulary() sends it: the reader sorts by it.
    item.updated_at = datetime.fromtimestamp(entry["updatedAt"] / 1000, tz=timezone.utc)


@router.put("", response_model=SyncWritten, responses={409: {"description": "base_rev is not the current revision"}})
def write_state(payload: SyncWrite, db: Session = Depends(get_db)) -> SyncWritten:
    rev = _claim_revision(db, payload.base_rev)
    if rev is None:
        meta = db.get(VocabSyncMeta, 1)
        raise HTTPException(status_code=409, detail={"message": "The notebook changed: read it again.", "rev": meta.rev if meta else 0})

    rows = {r.id: r for r in db.query(VocabSyncEntry).all()}
    entries = {e["id"]: e for e in payload.entries}
    for entry_id in rows.keys() | entries.keys() | payload.deleted.keys():
        row = rows.get(entry_id)
        if row is None:
            row = VocabSyncEntry(id=entry_id)
            db.add(row)
        entry = entries.get(entry_id)
        if entry is None and entry_id not in payload.deleted:
            # Neither kept nor removed by the client: no longer tracked.
            _reader_row(db, row, None)
            db.delete(row)
            continue
        stored = json.dumps(entry, ensure_ascii=False) if entry is not None else None
        removed_at = None if entry is not None else payload.deleted[entry_id]
        if row.payload == stored and row.deleted_at == removed_at and entry_id in rows:
            # Unchanged: leave its reader row alone (the reader may have changed its status).
            continue
        row.payload = stored
        row.updated_at = entry["updatedAt"] if entry is not None else None
        row.deleted_at = removed_at
        _reader_row(db, row, entry)

    db.commit()
    return SyncWritten(rev=rev)
