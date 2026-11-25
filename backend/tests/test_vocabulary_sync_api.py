"""Vocabulary sync API (US-25): the notebook of the extension and of the desktop app, stored
whole in SQLite. The clients merge (packages/core/src/vocabulary/sync.ts); the server keeps the
last merged state and a revision number, and refuses a write based on an older revision.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.models.vocabulary import VocabularyItem


@pytest.fixture
def client_and_db():
    """A client over an empty in-memory database (not language_tool.db)."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autocommit=False, autoflush=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    try:
        yield TestClient(app), Session
    finally:
        app.dependency_overrides.pop(get_db, None)


def entry(id: str, updated_at: int, **fields):
    """A VocabEntry as the clients store it (packages/core/src/types)."""
    base = {
        "id": id,
        "word": id,
        "lemma": id,
        "pos": "nom",
        "gender": None,
        "ipa": None,
        "definitions": [f"définition de {id}"],
        "note": "",
        "contextSentence": None,
        "sourceUrl": None,
        "sourceTitle": None,
        "status": "new",
        "saved": True,
        "ignoreSpelling": False,
        "createdAt": 1,
        "updatedAt": updated_at,
        "reviewCount": 0,
        "dueAt": 0,
        "ease": 2.5,
        "intervalDays": 0,
    }
    return {**base, **fields}


def test_starts_empty(client_and_db):
    client, _ = client_and_db
    res = client.get("/api/vocabulary/sync")
    assert res.status_code == 200
    assert res.json() == {"rev": 0, "entries": [], "deleted": {}}


def test_stores_the_whole_state_and_bumps_the_revision(client_and_db):
    client, _ = client_and_db
    ami = entry("ami", 10, note="un ami", ipa="a.mi", gender="m")
    res = client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [ami], "deleted": {"chat": 5}})
    assert res.status_code == 200
    assert res.json() == {"rev": 1}

    state = client.get("/api/vocabulary/sync").json()
    # Every field comes back as sent, accents included.
    assert state == {"rev": 1, "entries": [ami], "deleted": {"chat": 5}}


def test_replaces_the_previous_state(client_and_db):
    client, _ = client_and_db
    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("ami", 1), entry("chat", 1)], "deleted": {}})
    client.put("/api/vocabulary/sync", json={"base_rev": 1, "entries": [entry("ami", 2, status="known")], "deleted": {"chat": 3}})
    state = client.get("/api/vocabulary/sync").json()
    assert state["rev"] == 2
    assert [e["id"] for e in state["entries"]] == ["ami"]
    assert state["entries"][0]["status"] == "known"
    assert state["deleted"] == {"chat": 3}


def test_refuses_a_write_based_on_an_older_revision(client_and_db):
    client, _ = client_and_db
    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("ami", 1)], "deleted": {}})
    # Another client read rev 0 too, then writes: it must read again and merge.
    res = client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("chat", 1)], "deleted": {}})
    assert res.status_code == 409
    assert res.json()["detail"]["rev"] == 1
    assert [e["id"] for e in client.get("/api/vocabulary/sync").json()["entries"]] == ["ami"]


@pytest.mark.parametrize(
    "body",
    [
        {"base_rev": 0, "entries": [{"word": "sans id", "updatedAt": 1}], "deleted": {}},
        {"base_rev": 0, "entries": [{"id": "ami", "updatedAt": "hier"}], "deleted": {}},
        {"base_rev": 0, "entries": [entry("ami", 1), entry("ami", 2)], "deleted": {}},
        {"base_rev": 0, "entries": [], "deleted": {"ami": "hier"}},
        {"base_rev": -1, "entries": [], "deleted": {}},
    ],
)
def test_refuses_malformed_states(client_and_db, body):
    client, _ = client_and_db
    assert client.put("/api/vocabulary/sync", json=body).status_code == 422
    assert client.get("/api/vocabulary/sync").json()["rev"] == 0


def test_saved_words_show_in_the_reader_notebook(client_and_db):
    """The reader (frontend, /api/vocabulary) sees the synced words, like toBackendVocabulary()."""
    client, Session = client_and_db
    mangeons = entry("manger", 5, word="mangeons", lemma="manger", pos="verbe", definitions=["Avaler", "Prendre un repas"], status="learning", contextSentence="Nous mangeons.")
    spelling_only = entry("jsp", 5, saved=False, ignoreSpelling=True)
    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [mangeons, spelling_only], "deleted": {}})

    items = client.get("/api/vocabulary").json()
    assert [(it["lemma"], it["surface_form"], it["pos"], it["status"], it["definition"], it["context_sentence"]) for it in items] == [
        ("manger", "mangeons", "verbe", "learning", "Avaler; Prendre un repas", "Nous mangeons.")
    ]


def test_reader_rows_follow_changes_and_removals_but_keep_the_readers_own(client_and_db):
    client, Session = client_and_db
    with Session() as db:
        # Added by the reader (/api/vocabulary/lookup), not by sync: never removed by sync.
        db.add(VocabularyItem(lemma="livre", surface_form="livre", status="new", occurrences=3))
        db.commit()

    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("ami", 1), entry("chat", 1)], "deleted": {}})
    client.put(
        "/api/vocabulary/sync",
        json={"base_rev": 1, "entries": [entry("ami", 2, status="known"), entry("chat", 2, saved=False, ignoreSpelling=True)], "deleted": {}},
    )
    client.put("/api/vocabulary/sync", json={"base_rev": 2, "entries": [entry("chat", 2, saved=False, ignoreSpelling=True)], "deleted": {"ami": 3}})

    rows = {it["lemma"]: it["status"] for it in client.get("/api/vocabulary").json()}
    assert rows == {"livre": "new"}


def test_a_synced_word_already_in_the_reader_notebook_updates_that_row(client_and_db):
    client, Session = client_and_db
    with Session() as db:
        db.add(VocabularyItem(lemma="livre", surface_form="livres", status="new", occurrences=3))
        db.commit()
    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("livre", 1, status="known")], "deleted": {}})
    client.put("/api/vocabulary/sync", json={"base_rev": 1, "entries": [], "deleted": {"livre": 2}})

    items = client.get("/api/vocabulary").json()
    # Updated by the first sync; kept after the removal (the reader added it first).
    assert [(it["lemma"], it["status"], it["occurrences"]) for it in items] == [("livre", "known", 3)]


def test_a_put_leaves_the_reader_rows_of_unchanged_words_alone(client_and_db):
    """Review US-25 S4: the reader's own status change is not undone by the next sync of other words."""
    client, Session = client_and_db
    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("ami", 1_000)], "deleted": {}})
    assert client.patch("/api/vocabulary/lemma/ami/status", json={"status": "known"}).status_code == 200

    client.put("/api/vocabulary/sync", json={"base_rev": 1, "entries": [entry("ami", 1_000), entry("chat", 2_000)], "deleted": {}})

    rows = {it["lemma"]: it["status"] for it in client.get("/api/vocabulary").json()}
    assert rows == {"ami": "known", "chat": "new"}


def test_reader_rows_carry_the_time_of_the_word(client_and_db):
    """Review US-25 S4: updated_at follows the word's updatedAt (toBackendVocabulary), not the sync time."""
    from datetime import datetime, timezone

    client, Session = client_and_db
    when = int(datetime(2026, 3, 4, 5, 6, 7, tzinfo=timezone.utc).timestamp() * 1000)
    client.put("/api/vocabulary/sync", json={"base_rev": 0, "entries": [entry("ami", when)], "deleted": {}})
    with Session() as db:
        item = db.query(VocabularyItem).filter(VocabularyItem.lemma == "ami").one()
        assert item.updated_at.replace(tzinfo=timezone.utc) == datetime(2026, 3, 4, 5, 6, 7, tzinfo=timezone.utc)


def test_two_writes_at_once_on_the_same_revision_one_wins(tmp_path):
    """FastAPI runs these requests in parallel threads: the revision check must be atomic."""
    import threading

    engine = create_engine(f"sqlite:///{tmp_path / 'sync.db'}", connect_args={"check_same_thread": False, "timeout": 30})
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autocommit=False, autoflush=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    try:
        client = TestClient(app)
        start = threading.Barrier(8)
        codes = []

        def write(i):
            start.wait()
            body = {"base_rev": 0, "entries": [entry(f"mot{i}", 1)], "deleted": {}}
            codes.append(client.put("/api/vocabulary/sync", json=body).status_code)

        threads = [threading.Thread(target=write, args=(i,)) for i in range(8)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        assert sorted(codes) == [200] + [409] * 7
        state = client.get("/api/vocabulary/sync").json()
        assert state["rev"] == 1 and len(state["entries"]) == 1
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()
