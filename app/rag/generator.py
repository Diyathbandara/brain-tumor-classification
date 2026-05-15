"""
RAG explanation generator.

Supports three LLM providers selected by LLM_PROVIDER env var:
  - "anthropic"  — Anthropic Claude (requires ANTHROPIC_API_KEY)
  - "openai"     — OpenAI GPT (requires OPENAI_API_KEY)
  - "ollama"     — Ollama local models (requires Ollama running at OLLAMA_BASE_URL)

If RAG_ENABLED=false the /explain endpoint returns a static per-class explanation
without making any LLM call.
"""

import anthropic
import ollama
import openai

from app.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

SYSTEM_PROMPT = """You are a clinical AI assistant helping medical professionals understand
brain tumour classifications made by an AI system. You will be given:
1. A tumour classification label and confidence score
2. Relevant excerpts from peer-reviewed medical literature

Your task:
- Explain what this type of tumour is in clear, professional language
- Describe its typical characteristics visible on MRI
- Reference the provided literature sources
- Keep the explanation to 2-3 paragraphs

Rules:
- Do NOT make a diagnosis or clinical recommendation
- Always include the disclaimer that this is AI-assisted analysis, not a medical diagnosis
- If confidence is below 0.80, note that the classification is uncertain
- Use professional but accessible language suitable for a radiologist or medical student"""

DISCLAIMER = (
    "This explanation is for educational purposes only and does not constitute "
    "a medical diagnosis."
)

# Static fallbacks used when RAG_ENABLED=false
_STATIC_EXPLANATIONS: dict[str, str] = {
    "glioma": (
        "A glioma is a tumour that originates in the glial cells of the brain or spinal cord. "
        "Glial cells support and protect neurons. Gliomas are the most common type of primary "
        "brain tumour and can range from slow-growing (grade I-II) to aggressive (grade III-IV, "
        "such as glioblastoma). On MRI, gliomas typically appear as irregular masses with "
        "heterogeneous signal intensity, often with surrounding oedema and mass effect. "
        "High-grade gliomas frequently show contrast enhancement due to breakdown of the "
        "blood-brain barrier."
    ),
    "meningioma": (
        "A meningioma is a tumour that arises from the meninges, the membranes surrounding "
        "the brain and spinal cord. Most meningiomas are benign (WHO grade I) and slow-growing. "
        "On MRI, meningiomas typically appear as well-defined, homogeneous masses with a broad "
        "dural base. They commonly show intense, uniform contrast enhancement and may display "
        "a characteristic 'dural tail' sign. Calcification is present in approximately 20-25% "
        "of cases."
    ),
    "pituitary": (
        "A pituitary adenoma is a benign tumour of the pituitary gland, located at the base of "
        "the brain in the sella turcica. They are classified as microadenomas (<10 mm) or "
        "macroadenomas (≥10 mm). On MRI, pituitary adenomas appear in the sellar or suprasellar "
        "region. Microadenomas may appear as focal hypointense lesions on T1-weighted images, "
        "while macroadenomas can compress adjacent structures including the optic chiasm."
    ),
    "no_tumour": (
        "The MRI scan shows no evidence of a brain tumour. The brain parenchyma appears within "
        "normal limits with no abnormal masses, signal changes, or contrast-enhancing lesions "
        "identified. Normal anatomical structures are preserved."
    ),
}


def _call_llm(prompt: str) -> str:
    """Dispatch to the configured LLM provider and return the response text."""
    provider = settings.LLM_PROVIDER

    if provider == "anthropic":
        client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        message = client.messages.create(
            model=settings.ANTHROPIC_MODEL,
            max_tokens=settings.MAX_EXPLANATION_TOKENS,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        )
        return message.content[0].text

    elif provider == "openai":
        client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
        response = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            max_tokens=settings.MAX_EXPLANATION_TOKENS,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
        )
        return response.choices[0].message.content

    elif provider == "ollama":
        client = ollama.Client(host=settings.OLLAMA_BASE_URL)
        response = client.chat(
            model=settings.OLLAMA_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
        )
        return response["message"]["content"]

    else:
        raise ValueError(f"Unknown LLM_PROVIDER: {provider!r}. Expected 'anthropic', 'openai', or 'ollama'.")


def generate_explanation(
    prediction: str,
    confidence: float,
    chunks: list[dict],
) -> dict:
    """
    Generate a clinical explanation for a tumour classification result.

    If RAG_ENABLED=False, returns a static explanation without calling any LLM.
    The returned dict always contains 'explanation', 'sources', and 'disclaimer'.
    """
    if not settings.RAG_ENABLED:
        return {
            "explanation": _STATIC_EXPLANATIONS.get(prediction, "No explanation available."),
            "sources": [],
            "disclaimer": DISCLAIMER,
        }

    # Build context block from retrieved chunks
    context_parts: list[str] = []
    sources: list[dict] = []
    for i, chunk in enumerate(chunks):
        context_parts.append(f"[{i + 1}] {chunk.get('text', '')}")
        sources.append({
            "title": chunk.get("title", "Unknown"),
            "year": chunk.get("year", ""),
            "chunk": chunk.get("text", "")[:300],
        })

    context = "\n\n".join(context_parts) if context_parts else "No literature context available."

    uncertainty_note = (
        " Note: the confidence score is below 0.80, so this classification should be "
        "interpreted with caution."
        if confidence < 0.80
        else ""
    )

    prompt = (
        f"Tumour classification: {prediction}\n"
        f"Confidence score: {confidence:.4f}{uncertainty_note}\n\n"
        f"Relevant literature excerpts:\n{context}\n\n"
        "Please provide a clinical explanation of this classification."
    )

    explanation_text = _call_llm(prompt)
    logger.info(f"LLM explanation generated via provider={settings.LLM_PROVIDER}")

    return {
        "explanation": explanation_text,
        "sources": sources,
        "disclaimer": DISCLAIMER,
    }
