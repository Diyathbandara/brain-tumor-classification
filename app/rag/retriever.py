from pathlib import Path

import chromadb

from app.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

_collection = None


def _get_collection():
    global _collection
    if _collection is None:
        path = Path(settings.VECTORSTORE_PATH)
        path.mkdir(parents=True, exist_ok=True)
        client = chromadb.PersistentClient(path=str(path))
        _collection = client.get_or_create_collection("brain_tumour_literature")
    return _collection


def retrieve_chunks(prediction: str) -> list[dict]:
    """Query ChromaDB for the top-K chunks most relevant to the prediction label."""
    if not settings.RAG_ENABLED:
        return []

    query = f"{prediction} brain tumour MRI classification characteristics"
    try:
        collection = _get_collection()
        results = collection.query(
            query_texts=[query],
            n_results=settings.TOP_K_CHUNKS,
        )
        chunks: list[dict] = []
        for i, doc in enumerate(results["documents"][0]):
            meta = results["metadatas"][0][i] if results.get("metadatas") else {}
            chunks.append({
                "text": doc,
                "title": meta.get("title", "Unknown"),
                "year": meta.get("year", ""),
            })
        return chunks
    except Exception as exc:
        logger.warning(f"Retrieval failed: {exc}; returning empty chunks")
        return []
