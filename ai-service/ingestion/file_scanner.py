from pathlib import Path
from ingestion.language_detector import detect_language


# Directories that should never be scanned
IGNORED_DIRECTORIES = {
    ".git",
    ".venv",
    "venv",
    "env",
    "node_modules",
    "__pycache__",
    "dist",
    "build",
    ".next",
    ".idea",
    ".vscode",
    "coverage",
}


# Files that should not be indexed
IGNORED_FILES = {
    ".env",
    ".env.local",
    ".env.production",
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
}


# File extensions that RepoPilot can inspect
SUPPORTED_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx",
    ".java", ".c", ".h", ".cpp", ".cc",
    ".cs", ".go", ".rs", ".php", ".rb",
    ".swift", ".kt", ".html", ".css",
    ".scss", ".json", ".yaml", ".yml",
    ".md", ".sql", ".sh", ".ps1",
}


MAX_FILE_SIZE = 1 * 1024 * 1024  # 1 MB


def scan_repository(repository_path: str | Path) -> list[dict]:
    """
    Scan a repository and collect supported source files.

    Returns metadata for every eligible file.
    """

    root = Path(repository_path).resolve()

    if not root.exists() or not root.is_dir():
        raise ValueError(f"Invalid repository directory: {root}")

    scanned_files = []

    for file_path in root.rglob("*"):

        # Skip directories
        if not file_path.is_file():
            continue

        # Skip files inside ignored directories
        if any(part in IGNORED_DIRECTORIES for part in file_path.parts):
            continue

        # Skip sensitive and unwanted files
        if file_path.name.lower() in IGNORED_FILES:
            continue

        # Check supported extensions
        if file_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
            continue

        # Skip oversized files
        if file_path.stat().st_size > MAX_FILE_SIZE:
            continue

        scanned_files.append({
            "file_path": str(file_path),
            "relative_path": str(file_path.relative_to(root)),
            "file_name": file_path.name,
            "language": detect_language(file_path),
            "file_size": file_path.stat().st_size,
        })

    return scanned_files