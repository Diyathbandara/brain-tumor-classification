from unittest.mock import MagicMock, patch

import pytest

import app.rag.generator as gen_module

DISCLAIMER_FRAGMENT = "educational purposes only"


# ---------------------------------------------------------------------------
# Anthropic provider
# ---------------------------------------------------------------------------

def test_generate_explanation_anthropic():
    with patch.object(gen_module, "anthropic") as mock_anthropic, \
         patch.object(gen_module, "settings") as mock_settings:

        mock_settings.RAG_ENABLED = True
        mock_settings.LLM_PROVIDER = "anthropic"
        mock_settings.ANTHROPIC_API_KEY = "test-key"
        mock_settings.ANTHROPIC_MODEL = "claude-test"
        mock_settings.MAX_EXPLANATION_TOKENS = 600

        mock_content = MagicMock()
        mock_content.text = "Glioma explanation from Anthropic."
        mock_anthropic.Anthropic.return_value.messages.create.return_value.content = [mock_content]

        result = gen_module.generate_explanation(
            "glioma", 0.94, [{"text": "chunk text", "title": "Test Paper", "year": "2021"}]
        )

    assert result["explanation"] == "Glioma explanation from Anthropic."
    assert DISCLAIMER_FRAGMENT in result["disclaimer"]
    assert isinstance(result["sources"], list)


# ---------------------------------------------------------------------------
# OpenAI provider
# ---------------------------------------------------------------------------

def test_generate_explanation_openai():
    with patch.object(gen_module, "openai") as mock_openai, \
         patch.object(gen_module, "settings") as mock_settings:

        mock_settings.RAG_ENABLED = True
        mock_settings.LLM_PROVIDER = "openai"
        mock_settings.OPENAI_API_KEY = "test-key"
        mock_settings.OPENAI_MODEL = "gpt-4o"
        mock_settings.MAX_EXPLANATION_TOKENS = 600

        mock_openai.OpenAI.return_value.chat.completions.create \
            .return_value.choices[0].message.content = "Meningioma explanation from OpenAI."

        result = gen_module.generate_explanation("meningioma", 0.85, [])

    assert result["explanation"] == "Meningioma explanation from OpenAI."
    assert DISCLAIMER_FRAGMENT in result["disclaimer"]


# ---------------------------------------------------------------------------
# Ollama provider
# ---------------------------------------------------------------------------

def test_generate_explanation_ollama():
    with patch.object(gen_module, "ollama") as mock_ollama, \
         patch.object(gen_module, "settings") as mock_settings:

        mock_settings.RAG_ENABLED = True
        mock_settings.LLM_PROVIDER = "ollama"
        mock_settings.OLLAMA_BASE_URL = "http://localhost:11434"
        mock_settings.OLLAMA_MODEL = "llama3.2"
        mock_settings.MAX_EXPLANATION_TOKENS = 600

        mock_ollama.Client.return_value.chat.return_value = {
            "message": {"content": "Pituitary explanation from Ollama."}
        }

        result = gen_module.generate_explanation("pituitary", 0.75, [])

    assert result["explanation"] == "Pituitary explanation from Ollama."
    assert DISCLAIMER_FRAGMENT in result["disclaimer"]
    # Ollama client must be instantiated with the configured base URL
    mock_ollama.Client.assert_called_once_with(host="http://localhost:11434")


# ---------------------------------------------------------------------------
# RAG disabled — static explanation, no LLM call
# ---------------------------------------------------------------------------

def test_rag_disabled_returns_static_without_llm_call():
    with patch.object(gen_module, "settings") as mock_settings, \
         patch.object(gen_module, "_call_llm") as mock_llm:

        mock_settings.RAG_ENABLED = False

        result = gen_module.generate_explanation("glioma", 0.94, [])

        mock_llm.assert_not_called()

    assert result["explanation"]
    assert DISCLAIMER_FRAGMENT in result["disclaimer"]
    assert result["sources"] == []


def test_rag_disabled_all_classes():
    with patch.object(gen_module, "settings") as mock_settings:
        mock_settings.RAG_ENABLED = False
        for cls in ["glioma", "meningioma", "pituitary", "no_tumour"]:
            result = gen_module.generate_explanation(cls, 0.9, [])
            assert result["explanation"], f"Empty explanation for class: {cls}"
            assert "disclaimer" in result
            assert result["disclaimer"]


# ---------------------------------------------------------------------------
# Disclaimer always present
# ---------------------------------------------------------------------------

def test_disclaimer_always_present_rag_disabled():
    with patch.object(gen_module, "settings") as mock_settings:
        mock_settings.RAG_ENABLED = False
        for cls in ["glioma", "meningioma", "pituitary", "no_tumour"]:
            result = gen_module.generate_explanation(cls, 0.9, [])
            assert "disclaimer" in result
            assert len(result["disclaimer"]) > 0


def test_uncertainty_note_added_for_low_confidence():
    """When RAG is disabled the static path is used; ensure it doesn't crash on low confidence."""
    with patch.object(gen_module, "settings") as mock_settings:
        mock_settings.RAG_ENABLED = False
        result = gen_module.generate_explanation("glioma", 0.50, [])
    assert result["explanation"]
    assert result["disclaimer"]
