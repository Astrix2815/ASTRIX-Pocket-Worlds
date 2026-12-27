from app.task_store import _decode_specialists, _decode_write_operations


def test_specialist_json_is_decoded_safely():
    assert _decode_specialists('["gemini_research", "ollama_qwen_engineering"]') == [
        "gemini_research",
        "ollama_qwen_engineering",
    ]


def test_invalid_or_non_list_specialist_json_returns_empty_list():
    assert _decode_specialists("{bad json") == []
    assert _decode_specialists({"unexpected": "object"}) == []
    assert _decode_specialists(None) == []



def test_github_write_operations_are_decoded_safely():
    assert _decode_write_operations('["create_branch", "commit_file"]') == [
        "create_branch",
        "commit_file",
    ]
    assert _decode_write_operations('["create_branch", 4, null]') == ["create_branch"]
    assert _decode_write_operations("{bad json") == []
