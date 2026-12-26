import pytest
from fastapi.testclient import TestClient

from app import ollama_relay

def test_relay_rejects_missing_or_invalid_bearer_token(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')
    client = TestClient(ollama_relay.app)
    missing = client.post('/api/chat', json={'model': 'qwen3.5:4b', 'messages': []})
    invalid = client.post('/api/chat', headers={'Authorization': 'Bearer wrong'}, json={'model': 'qwen3.5:4b', 'messages': []})
    assert missing.status_code == 401
    assert invalid.status_code == 401

def test_relay_fails_closed_when_token_is_not_configured(monkeypatch):
    monkeypatch.delenv('OLLAMA_RELAY_TOKEN', raising=False)
    client = TestClient(ollama_relay.app)
    response = client.post('/api/chat', json={'model': 'qwen3.5:4b', 'messages': []})
    assert response.status_code == 503

def test_relay_rejects_oversized_content_length(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')
    client = TestClient(ollama_relay.app)
    oversized_body = b'x' * (ollama_relay.MAX_BODY_BYTES + 1)
    response = client.post('/api/chat', headers={'Authorization': 'Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'}, content=oversized_body)
    assert response.status_code == 413

def test_bearer_comparison_requires_exact_secret():
    assert ollama_relay.valid_bearer('Bearer secret', 'secret')
    assert not ollama_relay.valid_bearer('Bearer secret-extra', 'secret')
    assert not ollama_relay.valid_bearer('Basic secret', 'secret')
    assert not ollama_relay.valid_bearer(None, 'secret')
    assert not ollama_relay.valid_bearer('Bearer secret', '')
def test_relay_rejects_short_configured_token(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'too-short')
    client = TestClient(ollama_relay.app)
    response = client.post('/api/chat', json={'model': 'qwen3.5:4b', 'messages': []})
    assert response.status_code == 503
