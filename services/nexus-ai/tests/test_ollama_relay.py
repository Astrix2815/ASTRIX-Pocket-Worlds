import json

import httpx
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


def test_show_endpoint_requires_the_relay_bearer_token(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')
    client = TestClient(ollama_relay.app)

    missing = client.post('/api/show', json={'model': 'qwen3.5:4b'})
    invalid = client.post(
        '/api/show',
        headers={'Authorization': 'Bearer wrong'},
        json={'model': 'qwen3.5:4b'},
    )

    assert missing.status_code == 401
    assert invalid.status_code == 401


def test_show_endpoint_proxies_model_metadata_without_forwarding_relay_secret(monkeypatch):
    token = 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', token)
    monkeypatch.setattr(ollama_relay, 'OLLAMA_LOCAL_URL', 'http://ollama.test:11434')

    captured = {}

    def upstream_handler(request):
        captured['url'] = str(request.url)
        captured['body'] = json.loads(request.content)
        captured['authorization'] = request.headers.get('authorization')
        return httpx.Response(
            200,
            json={
                'details': {'family': 'qwen'},
                'model_info': {'general.architecture': 'qwen3'},
            },
        )

    original_async_client = httpx.AsyncClient

    def mock_async_client(*args, **kwargs):
        kwargs['transport'] = httpx.MockTransport(upstream_handler)
        return original_async_client(*args, **kwargs)

    monkeypatch.setattr(ollama_relay.httpx, 'AsyncClient', mock_async_client)
    payload = {'model': 'qwen3.5:4b', 'verbose': False}
    response = TestClient(ollama_relay.app).post(
        '/api/show',
        headers={'Authorization': f'Bearer {token}'},
        json=payload,
    )

    assert response.status_code == 200
    assert response.json()['details']['family'] == 'qwen'
    assert captured['url'] == 'http://ollama.test:11434/api/show'
    assert captured['body'] == payload
    assert captured['authorization'] is None
