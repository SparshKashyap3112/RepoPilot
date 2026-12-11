
from sentence_transformers import SentenceTransformer


class CodeEmbedder:

    def __init__(self, model_name="sentence-transformers/all-MiniLM-L6-v2"):

        print("Loading embedding model...")

        self.model = SentenceTransformer(model_name)

        print("Embedding model loaded successfully!")

    def generate_embeddings(self, texts: list[str]):

        if not texts:
            return []

        embeddings = self.model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=True
        )

        return embeddings


if __name__ == "__main__":

    embedder = CodeEmbedder()

    sample_code = [
        "def login(username, password): authenticate_user(username, password)",
        "def add(a, b): return a + b",
        "def register_user(email, password): create_account(email, password)"
    ]

    vectors = embedder.generate_embeddings(sample_code)

    print("\nNumber of vectors:", len(vectors))
    print("Vector dimensions:", vectors.shape)
    print("First vector:", vectors[0][:10])
