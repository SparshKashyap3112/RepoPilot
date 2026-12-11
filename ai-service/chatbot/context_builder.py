
class ContextBuilder:

    def __init__(self, max_chunks=5):
        self.max_chunks = max_chunks

    def build_context(self, search_results):

        if not search_results:
            return "No relevant code was found."

        context_parts = []

        # Limit the number of code chunks
        selected_results = search_results[:self.max_chunks]

        for index, result in enumerate(selected_results, start=1):

            metadata = result["metadata"]

            file_path = metadata["relative_path"]
            language = metadata["language"]
            start_line = metadata["start_line"]
            end_line = metadata["end_line"]

            code = result["content"]

            context = f"""
SOURCE {index}

File: {file_path}
Language: {language}
Lines: {start_line}-{end_line}

Code:
```{language.lower()}
{code}
```
"""

            context_parts.append(context)

        return "\n\n".join(context_parts)


if __name__ == "__main__":

    builder = ContextBuilder()

    # Sample search results for testing
    sample_results = [
        {
            "content": '"dependencies": {"react": "^19.0.0"}',
            "metadata": {
                "relative_path": "package.json",
                "language": "JSON",
                "start_line": 10,
                "end_line": 15
            }
        }
    ]

    context = builder.build_context(sample_results)

    print("\n========== GENERATED CONTEXT ==========")
    print(context)

