
from pathlib import Path


def chunk_file(
    file_path: str,
    chunk_size: int = 40,
    overlap: int = 10
) -> list[dict]:

    path = Path(file_path)

    if chunk_size <= 0:
        raise ValueError("chunk_size must be positive")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap must be smaller than chunk_size")

    try:
        content = path.read_text(
            encoding="utf-8",
            errors="ignore"
        )
    except OSError as error:
        print(f"Could not read {path}: {error}")
        return []

    lines = content.splitlines()
    chunks = []

    start = 0

    while start < len(lines):

        end = min(start + chunk_size, len(lines))

        chunk_content = "\n".join(lines[start:end])

        chunks.append({
            "file_path": str(path.resolve()),
            "file_name": path.name,
            "start_line": start + 1,
            "end_line": end,
            "content": chunk_content
        })

        start += chunk_size - overlap

    return chunks
