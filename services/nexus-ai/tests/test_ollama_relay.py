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


def test_relay_health_requires_authenticated_bearer_token(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'x' * 40)
    client = TestClient(ollama_relay.app)
    missing = client.get('/health')
    invalid = client.get('/health', headers={'Authorization': 'Bearer wrong'})
    assert missing.status_code == 401
    assert invalid.status_code == 401


def test_relay_health_fails_closed_when_local_ollama_is_unavailable(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'x' * 40)
    client = TestClient(ollama_relay.app)
    response = client.get('/health', headers={'Authorization': 'Bearer ' + 'x' * 40})
    assert response.status_code == 503
    assert 'Local Ollama is unavailable.' in response.text



def test_relay_health_returns_only_bounded_model_names(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'x' * 40)
    calls = {}

    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                'models': [
                    {'name': 'qwen3.5:4b'},
                    {'model': 'gemma3:4b'},
                    {'name': ''},
                    {'name': 'x' * 161},
                    'invalid'
                ]
            }

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            calls['timeout'] = kwargs.get('timeout')

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return False

        async def get(self, url):
            calls['url'] = url
            return FakeResponse()

    monkeypatch.setattr(ollama_relay.httpx, 'AsyncClient', FakeAsyncClient)
    client = TestClient(ollama_relay.app)
    response = client.get('/health', headers={'Authorization': 'Bearer ' + 'x' * 40})
    assert response.status_code == 200
    assert calls['url'] == ollama_relay.OLLAMA_LOCAL_URL + '/api/tags'
    assert response.json() == {
        'status': 'ok',
        'models': [{'name': 'qwen3.5:4b'}, {'name': 'gemma3:4b'}]
    }


def test_relay_health_rejects_invalid_model_metadata(monkeypatch):
    monkeypatch.setenv('OLLAMA_RELAY_TOKEN', 'x' * 40)

    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {'models': 'not-a-list'}

    class FakeAsyncClient:
        def __init__(self, **_kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return False

        async def get(self, _url):
            return FakeResponse()

    monkeypatch.setattr(ollama_relay.httpx, 'AsyncClient', FakeAsyncClient)
    client = TestClient(ollama_relay.app)
    response = client.get('/health', headers={'Authorization': 'Bearer ' + 'x' * 40})
    assert response.status_code == 503
    assert 'invalid model metadata' in response.text
