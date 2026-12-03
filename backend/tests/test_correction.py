"""Text correction endpoint. No network and no model download: the model call is replaced."""
import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app
from app.services.correction import corrector, explainer

client = TestClient(app)


@pytest.fixture
def fake_model(monkeypatch):
    """Replace the model with a lookup table of corrections."""
    table = {"Elle ne peux jamais aller au cinéma.": "Elle ne peut jamais aller au cinéma."}
    monkeypatch.setattr(corrector, "_generate", lambda sentences, _name: [table.get(s, s) for s in sentences])


def test_correct_returns_corrections_and_diff(fake_model):
    res = client.post("/api/correction/correct", json={"text": "Elle ne peux jamais aller au cinéma."})
    assert res.status_code == 200
    data = res.json()
    assert data["corrected_text"] == "Elle ne peut jamais aller au cinéma."
    [sentence] = data["sentences"]
    assert sentence["changed"] is True
    assert any(t["type"] == "replaced" and t["original"] == "peux" and t["replacement"] == "peut" for t in sentence["diff_tokens"])
    assert data["explanation_status"] == "not_requested"


def test_unchanged_sentences_are_not_marked_changed(fake_model):
    data = client.post("/api/correction/correct", json={"text": "Je mange une pomme. Nous avons visité le musée."}).json()
    assert [s["changed"] for s in data["sentences"]] == [False, False]


def test_model_unavailable_gives_503(monkeypatch):
    def boom(_name):
        raise corrector.CorrectionUnavailableError("install the extra")

    monkeypatch.setattr(corrector, "_load", boom)
    res = client.post("/api/correction/correct", json={"text": "Je mange."})
    assert res.status_code == 503
    assert "install the extra" in res.json()["detail"]


def test_empty_text_is_rejected():
    assert client.post("/api/correction/correct", json={"text": ""}).status_code == 422


def test_explain_with_placeholder_key_makes_no_request(fake_model, monkeypatch):
    assert get_settings().explain_api_key == explainer.API_KEY_PLACEHOLDER

    class NoNetwork:
        def __init__(self, *a, **k):
            raise AssertionError("no HTTP request may be sent with the placeholder key")

    monkeypatch.setattr(httpx, "AsyncClient", NoNetwork)
    data = client.post(
        "/api/correction/correct", json={"text": "Elle ne peux jamais aller au cinéma.", "explain": True}
    ).json()
    assert data["explanation_status"] == "not_configured"
    assert data["explanations"] == []
    assert data["corrected_text"] == "Elle ne peut jamais aller au cinéma."


def test_explain_with_key_parses_api_reply(fake_model, monkeypatch):
    monkeypatch.setattr(get_settings(), "explain_api_key", "test-key")
    sent = {}

    async def fake_post(settings, pairs):
        sent["pairs"] = pairs
        return {"choices": [{"message": {"content": '{"explanations": [{"index": 0, "explanation": "peux -> peut: the verb pouvoir agrees with elle."}]}'}}]}

    monkeypatch.setattr(explainer, "_post_chat", fake_post)
    data = client.post(
        "/api/correction/correct", json={"text": "Elle ne peux jamais aller au cinéma. Je mange.", "explain": True}
    ).json()
    assert data["explanation_status"] == "ok"
    assert sent["pairs"] == [("Elle ne peux jamais aller au cinéma.", "Elle ne peut jamais aller au cinéma.")]  # unchanged sentence not sent
    [e] = data["explanations"]
    assert e["original"] == "Elle ne peux jamais aller au cinéma."
    assert "pouvoir" in e["explanation"]


def test_explain_api_failure_is_reported_without_leaking_the_key(fake_model, monkeypatch):
    monkeypatch.setattr(get_settings(), "explain_api_key", "secret-key-123")

    async def failing(settings, pairs):
        raise httpx.ConnectError("boom")

    monkeypatch.setattr(explainer, "_post_chat", failing)
    res = client.post("/api/correction/correct", json={"text": "Elle ne peux jamais aller au cinéma.", "explain": True})
    data = res.json()
    assert data["explanation_status"] == "error"
    assert "secret-key-123" not in res.text
    assert data["corrected_text"] == "Elle ne peut jamais aller au cinéma."
