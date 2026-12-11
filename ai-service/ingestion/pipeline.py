from pathlib import Path
from ingestion.file_scanner import scan_repository
from ingestion.code_chunker import chunk_file
from ingestion.embedder import CodeEmbedder
from storage.vector_store import CodeVectorStore


def process_repository(
    repository_path: str,
    persist_directory: str = "data/chroma_db",
    collection_name: str = "repository_code",
    max_files: int | None = None,
    reset: bool = False
) -> dict:

    print("\n========== REPOPILOT INGESTION ==========")
    print(f"Target repository: {repository_path}")
    print(f"Vector store destination: {persist_directory}")

    # STEP 1: Scan repository
    print("\nSTEP 1: Scanning repository...")

    files = scan_repository(repository_path)

    print("Files discovered:", len(files))

    # Optional limit for testing
    if max_files is not None:
        files = files[:max_files]

    # Initialize vector store
    vector_store = CodeVectorStore(
        persist_directory=persist_directory,
        collection_name=collection_name
    )

    if reset:
        print("Resetting existing collection for clean re-indexing...")
        vector_store.reset()

    if not files:
        print("No supported code files found in repository.")
        return {
            "file_count": 0,
            "chunk_count": 0,
            "records": []
        }

    # STEP 2: Chunk all discovered files
    print("\nSTEP 2: Creating code chunks...")

    all_chunks = []

    for file_info in files:

        chunks = chunk_file(file_info["file_path"])

        for chunk in chunks:

            # Attach repository metadata
            chunk["relative_path"] = file_info["relative_path"]
            chunk["language"] = file_info["language"]

            all_chunks.append(chunk)

    print("Total chunks created:", len(all_chunks))

    if not all_chunks:
        print("No chunks generated from files.")
        return {
            "file_count": len(files),
            "chunk_count": 0,
            "records": []
        }

    # STEP 3: Generate embeddings
    print("\nSTEP 3: Generating embeddings...")

    embedder = CodeEmbedder()

    texts = [
        chunk["content"]
        for chunk in all_chunks
    ]

    embeddings = embedder.generate_embeddings(texts)

    # STEP 4: Combine chunks and vectors
    print("\nSTEP 4: Preparing indexed records...")

    records = []

    for chunk, embedding in zip(all_chunks, embeddings):

        records.append({
            "id": (
                f"{chunk['relative_path']}:"
                f"{chunk['start_line']}-"
                f"{chunk['end_line']}"
            ),
            "content": chunk["content"],
            "metadata": {
                "file_path": chunk["file_path"],
                "relative_path": chunk["relative_path"],
                "file_name": chunk["file_name"],
                "language": chunk["language"],
                "start_line": chunk["start_line"],
                "end_line": chunk["end_line"]
            },
            "embedding": embedding
        })

    # STEP 5: Store records in ChromaDB
    print("\nSTEP 5: Storing records in ChromaDB...")

    vector_store.add_records(records)

    total_chunks = vector_store.get_count()
    print("Total chunks in database:", total_chunks)

    print("\n========== INGESTION COMPLETE ==========")
    print("Total indexed files:", len(files))
    print("Total indexed chunks:", len(records))

    return {
        "file_count": len(files),
        "chunk_count": len(records),
        "records": records
    }


if __name__ == "__main__":
    repository = "../"

    result = process_repository(
        repository_path=repository,
        max_files=None
    )

    print("\nIngestion summary:", result["file_count"], "files,", result["chunk_count"], "chunks")
