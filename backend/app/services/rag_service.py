"""
RAG (Retrieval-Augmented Generation) service using ChromaDB.

Stores warranty document embeddings and retrieves relevant context
for the LLM to generate grounded answers.
"""

import os
from ..config import settings

_collection = None


def _onnx_model_ready() -> bool:
    """Check if the ChromaDB ONNX embedding model has been downloaded."""
    import pathlib
    cache = pathlib.Path.home() / ".cache" / "chroma" / "onnx_models" / "all-MiniLM-L6-v2"
    tar = cache / "onnx.tar.gz"
    if not tar.exists():
        return False
    # Full model is ~79MB; if file is under 50MB it's still downloading
    return tar.stat().st_size > 50_000_000


def get_collection():
    global _collection
    if _collection is not None:
        return _collection
    if not _onnx_model_ready():
        return None
    try:
        import chromadb
        chroma_dir = getattr(settings, "CHROMA_DIR", "./chroma_data")
        client = chromadb.PersistentClient(path=chroma_dir)
        _collection = client.get_or_create_collection(
            name="warranty_docs",
            metadata={"hnsw:space": "cosine"},
        )
        return _collection
    except Exception:
        try:
            import chromadb
            client = chromadb.Client()
            _collection = client.get_or_create_collection(name="warranty_docs")
            return _collection
        except Exception:
            return None


def index_document(doc_id: str, text: str, metadata: dict):
    """Add a document to the vector store."""
    collection = get_collection()
    if collection is None or not text.strip():
        return

    chunks = _chunk_text(text, chunk_size=500, overlap=50)
    if not chunks:
        return

    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [{**metadata, "chunk_index": i} for i in range(len(chunks))]

    try:
        collection.upsert(ids=ids, documents=chunks, metadatas=metadatas)
    except Exception:
        pass


def search_documents(query: str, product_id: str = None, n_results: int = 5) -> list[dict]:
    """Search for relevant document chunks."""
    collection = get_collection()
    if collection is None:
        return []

    where = {"product_id": product_id} if product_id else None

    try:
        results = collection.query(
            query_texts=[query],
            n_results=n_results,
            where=where,
        )

        docs = []
        if results and results["documents"]:
            for i, doc in enumerate(results["documents"][0]):
                meta = results["metadatas"][0][i] if results["metadatas"] else {}
                dist = results["distances"][0][i] if results["distances"] else 0
                docs.append({
                    "text": doc,
                    "metadata": meta,
                    "relevance": max(0, 1 - dist),
                })
        return docs
    except Exception:
        return []


def remove_product_docs(product_id: str):
    """Remove all document chunks for a product."""
    collection = get_collection()
    if collection is None:
        return
    try:
        collection.delete(where={"product_id": product_id})
    except Exception:
        pass


def _chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    """Split text into overlapping chunks."""
    if len(text) <= chunk_size:
        return [text] if text.strip() else []

    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        start = end - overlap
    return chunks
