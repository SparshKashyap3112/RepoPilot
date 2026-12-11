import re
from pathlib import Path

from ingestion.file_scanner import scan_repository


class KeywordSearch:

    STOPWORDS = {
        "the", "a", "an", "is", "are", "was", "were",
        "in", "on", "at", "to", "of", "for", "and",
        "or", "this", "that", "with", "from", "by",
        "what", "where", "when", "how", "why",
        "source", "code", "debugging"
    }

    def __init__(self, repository_path="../"):

        self.repository_path = str(
            Path(repository_path).resolve()
        )

        self.files = scan_repository(self.repository_path)

    def tokenize(self, text: str) -> list:

        tokens = re.findall(
            r"[A-Za-z_][A-Za-z0-9_]*",
            text.lower()
        )

        return [
            token for token in tokens
            if token not in self.STOPWORDS and len(token) > 1
        ]

    def matches_filter(self, file_info: dict, where) -> bool:

        if where is None:
            return True

        for key, value in where.items():

            if isinstance(value, dict) and "$in" in value:

                if file_info.get(key) not in value["$in"]:
                    return False

            elif file_info.get(key) != value:
                return False

        return True

    def calculate_score(self, line: str, tokens: list) -> float:

        line_lower = line.lower()
        score = 0

        for token in tokens:

            # Exact identifier match receives a higher score.
            if re.search(
                rf"(?<![A-Za-z0-9_]){re.escape(token)}(?![A-Za-z0-9_])",
                line_lower
            ):
                score += 3

            # Partial match receives a smaller score.
            elif token in line_lower:
                score += 1

        return score

    def search(
        self,
        query: str,
        top_k: int = 5,
        where=None
    ) -> list:

        if not query.strip() or top_k <= 0:
            return []

        tokens = list(dict.fromkeys(self.tokenize(query)))

        if not tokens:
            return []

        results = []

        for file_info in self.files:

            if not self.matches_filter(file_info, where):
                continue

            path = Path(file_info["file_path"])

            try:
                content = path.read_text(
                    encoding="utf-8",
                    errors="ignore"
                )
            except OSError:
                continue

            for line_number, line in enumerate(
                content.splitlines(),
                start=1
            ):

                if not line.strip():
                    continue

                score = self.calculate_score(line, tokens)

                if score <= 0:
                    continue

                results.append({
                    "file_path": file_info["relative_path"],
                    "file_name": file_info["file_name"],
                    "language": file_info["language"],
                    "line_number": line_number,
                    "content": line.strip(),
                    "score": score
                })

        # Rank all matches instead of returning the first files scanned.
        results.sort(
            key=lambda result: (
                -result["score"],
                result["file_path"],
                result["line_number"]
            )
        )

        return results[:top_k]


if __name__ == "__main__":

    keyword_search = KeywordSearch()

    query = "authenticate_user"

    results = keyword_search.search(query, top_k=5)

    print("\n========== KEYWORD SEARCH RESULTS ==========")

    if not results:
        print("No matching code found.")

    for index, result in enumerate(results, start=1):

        print(f"\nResult {index}")
        print("File:", result["file_path"])
        print("Language:", result["language"])
        print("Line:", result["line_number"])
        print("Score:", result["score"])
        print("Code:", result["content"])
