import re
from pathlib import Path

from retrieval.hybrid_search import HybridSearch


class ErrorAnalyzer:

    def __init__(self):
        self.hybrid_search = HybridSearch()

        # error_analyzer.py is inside RepoPilot/ai-service/debugger/
        self.ai_service_root = Path(__file__).resolve().parents[1]
        self.repository_root = self.ai_service_root.parent

    def extract_error_details(self, error_text: str) -> dict:

        error_type_match = re.search(
            r"\b([A-Za-z_][A-Za-z0-9_]*(?:Error|Exception))\b",
            error_text
        )

        error_type = error_type_match.group(1) if error_type_match else None

        # Extract every Python traceback frame.
        frames = re.findall(
            r'File ["' + "'" + r'](.+?)["' + "'" + r'], line (\d+), in ([^\n]+)',
            error_text
        )

        file_name = None
        file_path = None
        line_number = None
        function_name = None

        # The last traceback frame is normally the innermost failing frame.
        if frames:
            file_path, line, function_name = frames[-1]
            line_number = int(line)
            file_name = Path(file_path).name

        else:
            # Basic fallback for non-Python errors.
            file_match = re.search(
                r'([A-Za-z0-9_./\\-]+\.(?:js|jsx|ts|tsx|py))',
                error_text
            )

            if file_match:
                file_path = file_match.group(1)
                file_name = Path(file_path).name

            line_match = re.search(r":(\d+):\d+", error_text)

            if line_match:
                line_number = int(line_match.group(1))

            function_match = re.search(
                r"(?:at\s+|in\s+)([A-Za-z_][A-Za-z0-9_]*)",
                error_text
            )

            if function_match:
                function_name = function_match.group(1)

        language = "python" if (
            "Traceback" in error_text or
            (file_path and file_path.endswith(".py"))
        ) else "javascript"

        # Extract useful error-related identifiers.
        keywords = re.findall(
            r"\b[A-Za-z_][A-Za-z0-9_]*\b",
            error_text
        )

        ignored = {
            "traceback", "most", "recent", "call", "last",
            "file", "line", "in", "error", "exception"
        }

        keywords = list(dict.fromkeys(
            word for word in keywords
            if word.lower() not in ignored
        ))

        return {
            "error_type": error_type,
            "language": language,
            "file_name": file_name,
            "file_path": file_path,
            "line_number": line_number,
            "function_name": function_name,
            "keywords": keywords
        }

    def resolve_source_path(self, traceback_path: str):

        if not traceback_path:
            return None

        raw_path = Path(traceback_path)

        candidates = []

        if raw_path.is_absolute():
            candidates.append(raw_path)
        else:
            candidates.append(self.repository_root / raw_path)
            candidates.append(self.ai_service_root / raw_path)

        for candidate in candidates:

            try:
                resolved = candidate.resolve()

                # Only allow files inside this repository.
                allowed = (
                    resolved.is_relative_to(self.repository_root) or
                    resolved.is_relative_to(self.ai_service_root)
                )

                if allowed and resolved.is_file():
                    return resolved

            except (OSError, ValueError):
                continue

        return None

    def retrieve_source_code(self, error_details: dict):

        traceback_path = error_details.get("file_path")
        line_number = error_details.get("line_number")

        source_path = self.resolve_source_path(traceback_path)

        if source_path is None:
            print("Could not resolve traceback file on disk.")
            return None

        try:
            lines = source_path.read_text(
                encoding="utf-8",
                errors="ignore"
            ).splitlines()
        except OSError as error:
            print("Could not read source file:", error)
            return None

        if not lines:
            return None

        if line_number is None:
            start_line = 1
            end_line = min(len(lines), 80)
        else:
            # Include context before and after the failing line.
            start_line = max(1, line_number - 15)
            end_line = min(len(lines), line_number + 15)

        content = "\n".join(
            f"{index}: {lines[index - 1]}"
            for index in range(start_line, end_line + 1)
        )

        try:
            relative_path = str(
                source_path.relative_to(self.repository_root)
            )
        except ValueError:
            relative_path = str(source_path)

        print("Directly retrieved source:", relative_path)

        return {
            "content": content,
            "metadata": {
                "file_path": relative_path,
                "file_name": source_path.name,
                "language": error_details.get("language"),
                "start_line": start_line,
                "end_line": end_line
            },
            "source": "direct_filesystem"
        }

    def investigate_repository(
        self,
        error_details: dict,
        top_k: int = 8
    ) -> list:

        file_name = error_details.get("file_name")
        function_name = error_details.get("function_name")
        error_type = error_details.get("error_type")
        keywords = error_details.get("keywords", [])

        relevant_code = []

        # STEP 1: Retrieve the exact source file directly.
        direct_result = self.retrieve_source_code(error_details)

        if direct_result:
            relevant_code.append(direct_result)

        # STEP 2: Use hybrid search as supplementary retrieval.
        query_parts = [
            error_type or "",
            file_name or "",
            function_name or "",
            *keywords[:12],
            "source code debugging"
        ]

        query = " ".join(part for part in query_parts if part)

        print("\nSearching repository for:", query)

        try:
            results = self.hybrid_search.search(
                query=query,
                top_k=30
            )
        except Exception as error:
            print("Supplementary hybrid search failed:", error)
            results = []

        # Only retain results belonging to the traceback file.
        # Never present unrelated semantic matches as exact evidence.
        for result in results:

            metadata = result.get("metadata", {})
            indexed_name = metadata.get("file_name", "")

            if not file_name or indexed_name.lower() != file_name.lower():
                continue

            # Avoid returning duplicate chunks.
            result_key = (
                metadata.get("file_path"),
                metadata.get("start_line"),
                metadata.get("end_line")
            )

            already_present = any(
                (
                    item.get("metadata", {}).get("file_path"),
                    item.get("metadata", {}).get("start_line"),
                    item.get("metadata", {}).get("end_line")
                ) == result_key
                for item in relevant_code
            )

            if not already_present:
                relevant_code.append(result)

        # STEP 3: Put the chunk containing the failing line first.
        error_line = error_details.get("line_number")

        if error_line and len(relevant_code) > 1:

            relevant_code[1:] = sorted(
                relevant_code[1:],
                key=lambda result: (
                    0 if (
                        result.get("metadata", {}).get("start_line", 0)
                        <= error_line
                        <= result.get("metadata", {}).get("end_line", 0)
                    ) else 1,
                    abs(
                        result.get("metadata", {}).get("start_line", 0)
                        - error_line
                    )
                )
            )

        return relevant_code[:top_k]

    def analyze(self, error_text: str) -> dict:

        details = self.extract_error_details(error_text)

        relevant_code = self.investigate_repository(details)

        return {
            "error_details": details,
            "relevant_code": relevant_code,
            "results_found": len(relevant_code)
        }


if __name__ == "__main__":

    analyzer = ErrorAnalyzer()

    sample_error = """
    Traceback (most recent call last):
      File "debugger/test_cases/sample_bug.py", line 14, in <module>
        print(service.get_user(3))
      File "debugger/test_cases/sample_bug.py", line 9, in get_user
        return users[user_id]
    KeyError: 3
    """

    result = analyzer.analyze(sample_error)

    print("\n========== ERROR DETAILS ==========")
    print(result["error_details"])

    print("\n========== RELEVANT CODE ==========")

    for record in result["relevant_code"]:
        print("\nMetadata:", record.get("metadata"))
        print("Source:", record.get("source", "hybrid_search"))
        print("Content:\n", record.get("content", "")[:1500])

    print("\nResults found:", result["results_found"])
