"""
One-time ingestion script: chunk + embed medical literature PDFs into ChromaDB.

Usage:
    python -m app.rag.ingest

Add PDFs to rag_data/literature/ before running.
"""

from pathlib import Path

import chromadb
from pypdf import PdfReader

from app.config import settings
from app.rag.embedder import get_embedder
from app.utils.logger import get_logger

logger = get_logger(__name__)

LITERATURE_DIR = Path("rag_data/literature")
CHUNK_SIZE = 500   # words per chunk
CHUNK_OVERLAP = 50  # word overlap between successive chunks


def _chunk_text(text: str) -> list[str]:
    words = text.split()
    chunks: list[str] = []
    start = 0
    while start < len(words):
        end = start + CHUNK_SIZE
        chunk = " ".join(words[start:end])
        if chunk.strip():
            chunks.append(chunk)
        start += CHUNK_SIZE - CHUNK_OVERLAP
    return chunks


def ingest() -> None:
    pdfs = sorted(LITERATURE_DIR.glob("*.pdf"))
    if not pdfs:
        logger.warning(f"No PDFs found in {LITERATURE_DIR}")
        return

    vectorstore_path = Path(settings.VECTORSTORE_PATH)
    vectorstore_path.mkdir(parents=True, exist_ok=True)

    client = chromadb.PersistentClient(path=str(vectorstore_path))
    collection = client.get_or_create_collection("brain_tumour_literature")
    embedder = get_embedder()

    total_chunks = 0
    for pdf_path in pdfs:
        logger.info(f"Processing {pdf_path.name}")
        try:
            reader = PdfReader(str(pdf_path))
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
            chunks = _chunk_text(text)

            embeddings = embedder.encode(chunks, convert_to_numpy=True).tolist()
            ids = [f"{pdf_path.stem}_{i}" for i in range(len(chunks))]
            metadatas = [
                {"title": pdf_path.stem, "year": "", "source": str(pdf_path)}
                for _ in chunks
            ]

            collection.upsert(
                ids=ids,
                documents=chunks,
                embeddings=embeddings,
                metadatas=metadatas,
            )
            total_chunks += len(chunks)
            logger.info(f"  Ingested {len(chunks)} chunks from {pdf_path.name}")
        except Exception as exc:
            logger.error(f"  Failed to process {pdf_path.name}: {exc}")

    logger.info(f"Ingestion complete: {total_chunks} chunks from {len(pdfs)} documents")


if __name__ == "__main__":
    ingest()
