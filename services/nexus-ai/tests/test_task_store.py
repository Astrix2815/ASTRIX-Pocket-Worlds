from app.task_store import _decode_specialists


def test_specialist_json_is_decoded_safely():
    assert _decode_specialists('["gemini_research", "ollama_qwen_engineering"]') == [
        "gemini_research",
        "ollama_qwen_engineering",
    ]


def test_invalid_or_non_list_specialist_json_returns_empty_list():
    assert _decode_specialists("{bad json") == []
    assert _decode_specialists({"unexpected": "object"}) == []
    assert _decode_specialists(None) == []
