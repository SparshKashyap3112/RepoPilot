from pathlib import Path

from retrieval.code_retriever import CodeRetriever
from retrieval.keyword_search import KeywordSearch
from ingestion.code_chunker import chunk_file


class HybridSearch:

    def __init__(
        self,
        repository_path: str = "../",
        persist_directory: str = "data/chroma_db",
        collection_name: str = "repository_code"
    ):
        self.repository_path = str(Path(repository_path).resolve())
        self.persist_directory = persist_directory
        self.collection_name = collection_name

        self.semantic_search = CodeRetriever(
            persist_directory=persist_directory,
            collection_name=collection_name
        )

        self.keyword_search = KeywordSearch(
            repository_path=self.repository_path
        )

    def reciprocal_rank_fusion(
        self,
        semantic_results,
        keyword_results,
        k=60
    ):

        scores = {}
        documents = {}

        # STEP 1: Process semantic results
        if semantic_results and semantic_results.get("documents"):

            semantic_docs = semantic_results["documents"][0]
            semantic_metadata = semantic_results["metadatas"][0]

            for rank, document in enumerate(semantic_docs, start=1):

                metadata = semantic_metadata[rank - 1]

                file_path = Path(
                    metadata.get("relative_path", metadata.get("file_path", ""))
                ).as_posix()

                key = (
                    file_path,
                    metadata.get("start_line", 1),
                    metadata.get("end_line", 1)
                )

                scores[key] = scores.get(key, 0) + 1 / (k + rank)

                documents[key] = {
                    "content": document,
                    "metadata": metadata,
                    "sources": ["semantic"]
                }

        # STEP 2: Map keyword matches to their original chunks
        keyword_seen = set()

        for rank, result in enumerate(keyword_results, start=1):

            file_path = Path(
                self.repository_path
            ) / result["file_path"]

            chunks = chunk_file(str(file_path))

            matching_chunk = None

            for chunk in chunks:

                if (
                    chunk["start_line"]
                    <= result["line_number"]
                    <= chunk["end_line"]
                ):
                    matching_chunk = chunk
                    break

            if matching_chunk is None:
                continue

            relative_path = Path(
                result["file_path"]
            ).as_posix()

            key = (
                relative_path,
                matching_chunk["start_line"],
                matching_chunk["end_line"]
            )

            # Avoid rewarding the same chunk repeatedly
            if key not in keyword_seen:

                scores[key] = scores.get(key, 0) + 1 / (k + rank)

                keyword_seen.add(key)

            if key not in documents:

                documents[key] = {
                    "content": matching_chunk["content"],
                    "metadata": {
                        "relative_path": relative_path,
                        "file_path": str(file_path),
                        "language": result["language"],
                        "start_line": matching_chunk["start_line"],
                        "end_line": matching_chunk["end_line"]
                    },
                    "sources": ["keyword"]
                }

            elif "keyword" not in documents[key]["sources"]:

                documents[key]["sources"].append("keyword")

        # STEP 3: Sort by combined RRF score
        ranked_keys = sorted(
            scores,
            key=lambda key: scores[key],
            reverse=True
        )

        # STEP 4: Build final results
        final_results = []

        for key in ranked_keys:

            item = documents[key]

            final_results.append({
                "score": scores[key],
                "content": item["content"],
                "metadata": item["metadata"],
                "sources": item["sources"]
            })

        return final_results

    def search(self, query: str, top_k: int = 5, where=None):

        # Semantic search with metadata filtering
        semantic_results = self.semantic_search.retrieve(
            query,
            top_k=top_k,
            where=where
        )

        # Keyword search with metadata filtering
        keyword_results = self.keyword_search.search(
            query,
            top_k=top_k,
            where=where
        )

        # Combine both results using Reciprocal Rank Fusion
        return self.reciprocal_rank_fusion(
            semantic_results,
            keyword_results
        )


if __name__ == "__main__":

    hybrid = HybridSearch()

    query = "dependencies"

    results = hybrid.search(query)

    print("\n========== HYBRID SEARCH RESULTS ==========")

    for index, result in enumerate(results, start=1):

        metadata = result["metadata"]

        print(f"\nResult {index}")
        print("File:", metadata["relative_path"])
        print("Language:", metadata["language"])
        print("Lines:", metadata["start_line"], "-", metadata["end_line"])
        print("Sources:", result["sources"])
        print("RRF Score:", result["score"])
        print("-" * 50)
