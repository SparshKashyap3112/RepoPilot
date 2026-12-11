from ingestion.embedder import CodeEmbedder
from storage.vector_store import CodeVectorStore


class CodeRetriever:

    def __init__(
        self,
        persist_directory="data/chroma_db",
        collection_name="repository_code"
    ):

        # Load embedding model
        self.embedder = CodeEmbedder()

        # Connect to the selected repository's ChromaDB
        self.vector_store = CodeVectorStore(
            persist_directory=persist_directory,
            collection_name=collection_name
        )

    def retrieve(self, query: str, top_k: int = 5, where=None):

        if not query.strip():
            return {}

        print(f"\nSearching vector store for: {query}")

        # Convert query into embedding
        query_embedding = self.embedder.generate_embeddings(
            [query]
        )[0]

        # Search vector database
        results = self.vector_store.search(
            query_embedding=query_embedding,
            n_results=top_k,
            where=where
        )

        return results


if __name__ == "__main__":

    retriever = CodeRetriever()

    query = "Where are the project dependencies defined?"

    results = retriever.retrieve(query)

    print("\n========== SEARCH RESULTS ==========")

    if not results or not results.get("documents"):
        print("No matching code found.")
    else:
        for i, document in enumerate(results["documents"][0]):
            metadata = results["metadatas"][0][i]
            distance = results["distances"][0][i]

            print(f"\nResult {i + 1}")
            print("File:", metadata["relative_path"])
            print("Language:", metadata["language"])
            print("Lines:", metadata["start_line"], "-", metadata["end_line"])
            print("Distance:", distance)
            print("-" * 50)
