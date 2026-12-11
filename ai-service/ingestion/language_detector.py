from pathlib import Path


# Maps file extensions to programming languages
EXTENSION_TO_LANGUAGE = {
    ".py": "Python",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".java": "Java",
    ".c": "C",
    ".h": "C/C++ Header",
    ".cpp": "C++",
    ".cc": "C++",
    ".cxx": "C++",
    ".cs": "C#",
    ".go": "Go",
    ".rs": "Rust",
    ".php": "PHP",
    ".rb": "Ruby",
    ".swift": "Swift",
    ".kt": "Kotlin",
    ".html": "HTML",
    ".css": "CSS",
    ".scss": "SCSS",
    ".json": "JSON",
    ".yaml": "YAML",
    ".yml": "YAML",
    ".md": "Markdown",
    ".sql": "SQL",
    ".sh": "Shell",
    ".ps1": "PowerShell",
}


# Special filenames that don't have conventional extensions
SPECIAL_FILENAMES = {
    "dockerfile": "Dockerfile",
    "makefile": "Makefile",
}


def detect_language(file_path: str | Path) -> str:
    """
    Detect the language of a file using its extension or filename.

    Args:
        file_path: Path of the file.

    Returns:
        Detected language or 'Unknown'.
    """

    path = Path(file_path)

    filename = path.name.lower()

    # Check special filenames first
    if filename in SPECIAL_FILENAMES:
        return SPECIAL_FILENAMES[filename]

    # Detect using file extension
    extension = path.suffix.lower()

    return EXTENSION_TO_LANGUAGE.get(extension, "Unknown")