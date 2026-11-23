"""Synced notebook (US-25): the whole notebook of the extension and the desktop app.

The clients merge (packages/core/src/vocabulary/sync.ts) and write the result back; the server
only keeps it, with a revision number so that a write based on an older state is refused.
Entries are kept as the clients send them (JSON of `VocabEntry`): fields the backend does not
use (IPA, review schedule, note…) make the round trip unchanged.
"""

from sqlalchemy import BigInteger, Column, ForeignKey, Integer, String, Text

from app.core.database import Base


class VocabSyncEntry(Base):
    """One word: its entry (`payload`), or only the time it was removed (`deleted_at`)."""

    __tablename__ = "vocab_sync_entries"

    id = Column(String(128), primary_key=True)  # VocabEntry.id: the normalized lemma
    payload = Column(Text, nullable=True)  # JSON VocabEntry; NULL once removed
    updated_at = Column(BigInteger, nullable=True)  # VocabEntry.updatedAt (epoch ms)
    deleted_at = Column(BigInteger, nullable=True)  # epoch ms, when removed
    # The `vocabulary_items` row this word created for the reader, removed with the word.
    item_id = Column(Integer, ForeignKey("vocabulary_items.id", ondelete="SET NULL"), nullable=True)


class VocabSyncMeta(Base):
    """A single row: the revision of the synced state (0 = never written)."""

    __tablename__ = "vocab_sync_meta"

    id = Column(Integer, primary_key=True)
    rev = Column(Integer, nullable=False, default=0)
