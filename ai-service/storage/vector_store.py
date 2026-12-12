import chromadb
from pathlib import Path


class CodeVectorStore:

    def __init__(
        self,
        persist_directory="data/chroma_db",
        collection_name="repository_code"
    ):
        self.persist_directory = str(Path(persist_directory).resolve())
        self.collection_name = collection_name

        # STEP 1: Create persistent ChromaDB client
        self.client = chromadb.PersistentClient(
            path=self.persist_directory
        )

        # STEP 2: Create or retrieve collection
        self.collection = self.client.get_or_create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine"}
        )

        print(f"ChromaDB initialized at: {self.persist_directory} (Collection: {collection_name})")

    # Clear existing collection for re-indexing
    def reset(self):
        try:
            self.client.delete_collection(name=self.collection_name)
        except Exception as error:
            print(f"Collection reset notice: {error}")

        self.collection = self.client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"}
        )
        print(f"Collection {self.collection_name} reset successfully.")

    # STEP 3: Store code chunks and embeddings
    def add_records(self, records):

        if not records:
            print("No records to store.")
            return

        self.collection.upsert(
            ids=[record["id"] for record in records],
            documents=[
                record["content"] for record in records
            ],
            metadatas=[
                record["metadata"] for record in records
            ],
            embeddings=[
                record["embedding"].tolist()
                for record in records
            ]
        )

        print(f"Stored {len(records)} records successfully!")

    # STEP 4: Get total stored chunks
    def get_count(self):

        return self.collection.count()

    # STEP 5: Search for similar code chunks
    def search(self, query_embedding, n_results=5, where=None):

        total_records = self.collection.count()

        if total_records == 0:
            return {}

        search_arguments = {
            "query_embeddings": [query_embedding.tolist()],
            "n_results": min(n_results, total_records),
            "include": [
                "documents",
                "metadatas",
                "distances"
            ]
        }

        if where is not None:
            search_arguments["where"] = where

        results = self.collection.query(**search_arguments)

        return results


if __name__ == "__main__":

    vector_store = CodeVectorStore()

    print("Total stored chunks:", vector_store.get_count())
