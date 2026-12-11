import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional


class RepositoryHealthAnalyzer:
    """
    Performs comprehensive static health analysis on a repository codebase.
    Calculates overall score (0-100), health grade (A-F), and categorical sub-scores.
    """

    EXCLUDED_DIRS = {
        ".git", "node_modules", "__pycache__", ".venv", "venv",
        "env", ".repopilot", "dist", "build", ".next", ".cache", "coverage"
    }

    LANG_EXTENSIONS = {
        ".py": "Python",
        ".ts": "TypeScript",
        ".tsx": "TypeScript (React)",
        ".js": "JavaScript",
        ".jsx": "JavaScript (React)",
        ".html": "HTML",
        ".css": "CSS",
        ".json": "JSON",
        ".md": "Markdown",
        ".sql": "SQL",
        ".sh": "Shell",
        ".yml": "YAML",
        ".yaml": "YAML",
    }

    def __init__(self, repository_path: str):
        self.repo_path = Path(repository_path).resolve()
        if not self.repo_path.exists() or not self.repo_path.is_dir():
            raise ValueError(f"Repository directory does not exist: {repository_path}")

    def analyze(self) -> Dict[str, Any]:
        """
        Executes static analysis across repository files and returns health telemetry.
        """
        files_data = self._scan_files()

        total_files = len(files_data)
        if total_files == 0:
            return self._empty_repository_report()

        total_lines = sum(f["total_lines"] for f in files_data)
        total_code = sum(f["code_lines"] for f in files_data)
        total_comments = sum(f["comment_lines"] for f in files_data)
        total_blank = sum(f["blank_lines"] for f in files_data)

        # Languages breakdown
        lang_counts: Dict[str, int] = {}
        for f in files_data:
            lang = f["language"]
            lang_counts[lang] = lang_counts.get(lang, 0) + 1

        # Test & Doc identification
        test_files = [f for f in files_data if f["is_test"]]
        doc_files = [f for f in files_data if f["is_doc"]]

        test_ratio = len(test_files) / max(total_files - len(doc_files), 1)
        comment_ratio = total_comments / max(total_code, 1)

        # Category scores (0 - 100)
        maintainability_score = self._calc_maintainability(files_data)
        test_coverage_score = min(100.0, round(test_ratio * 250, 1))
        documentation_score = self._calc_doc_score(doc_files, comment_ratio)
        complexity_score = self._calc_complexity_score(files_data)
        security_hygiene_score = self._calc_security_score(files_data)

        # Weighted aggregate health score
        health_score = round(
            (maintainability_score * 0.25) +
            (test_coverage_score * 0.25) +
            (documentation_score * 0.15) +
            (complexity_score * 0.20) +
            (security_hygiene_score * 0.15),
            1
        )
        health_score = max(0.0, min(100.0, health_score))

        grade = self._score_to_grade(health_score)

        return {
            "health_score": health_score,
            "grade": grade,
            "status": "Healthy" if health_score >= 70 else ("Needs Attention" if health_score >= 50 else "Critical"),
            "summary": {
                "total_files": total_files,
                "total_lines": total_lines,
                "code_lines": total_code,
                "comment_lines": total_comments,
                "blank_lines": total_blank,
                "test_files": len(test_files),
                "doc_files": len(doc_files),
                "comment_to_code_ratio": round(comment_ratio, 3),
                "test_to_source_ratio": round(test_ratio, 3),
            },
            "category_scores": {
                "maintainability": maintainability_score,
                "testability": test_coverage_score,
                "documentation": documentation_score,
                "code_simplicity": complexity_score,
                "security_hygiene": security_hygiene_score,
            },
            "languages": lang_counts,
            "highlights": self._generate_highlights(health_score, test_ratio, comment_ratio, files_data),
        }

    def _scan_files(self) -> List[Dict[str, Any]]:
        results = []
        for root, dirs, files in os.walk(self.repo_path):
            dirs[:] = [d for d in dirs if d not in self.EXCLUDED_DIRS and not d.startswith(".")]

            for fname in files:
                if fname.startswith("."):
                    continue

                fpath = Path(root) / fname
                ext = fpath.suffix.lower()
                lang = self.LANG_EXTENSIONS.get(ext, "Other")

                try:
                    content = fpath.read_text(encoding="utf-8", errors="replace")
                except Exception:
                    continue

                lines = content.splitlines()
                total_lines = len(lines)
                blank_lines = sum(1 for line in lines if not line.strip())

                # Comment count heuristics
                comment_lines = 0
                for line in lines:
                    trimmed = line.strip()
                    if trimmed.startswith("#") or trimmed.startswith("//") or trimmed.startswith("/*") or trimmed.startswith("*"):
                        comment_lines += 1

                code_lines = max(0, total_lines - blank_lines - comment_lines)

                is_test = bool(
                    re.search(r"(?:test_|_test|\.test\.|\.spec\.)", fname, re.IGNORECASE)
                    or "tests" in Path(root).parts
                )
                is_doc = ext == ".md" or "docs" in Path(root).parts or fname.lower() in ("readme", "contributing", "license")

                # Count deeply nested or long functions heuristically
                max_indent = 0
                for line in lines:
                    if line.strip():
                        indent = len(line) - len(line.lstrip(" "))
                        max_indent = max(max_indent, indent)

                results.append({
                    "name": fname,
                    "rel_path": str(fpath.relative_to(self.repo_path)).replace("\\", "/"),
                    "language": lang,
                    "total_lines": total_lines,
                    "code_lines": code_lines,
                    "comment_lines": comment_lines,
                    "blank_lines": blank_lines,
                    "is_test": is_test,
                    "is_doc": is_doc,
                    "max_indent": max_indent,
                    "has_suspicious_patterns": bool(re.search(r"(?:password\s*=|api_key\s*=|secret\s*=|TODO|FIXME)", content, re.IGNORECASE)),
                })

        return results

    def _calc_maintainability(self, files: List[Dict[str, Any]]) -> float:
        large_files = sum(1 for f in files if f["code_lines"] > 400)
        large_file_ratio = large_files / max(len(files), 1)
        base = 100.0 - (large_file_ratio * 80.0)
        return max(30.0, min(100.0, round(base, 1)))

    def _calc_doc_score(self, doc_files: List[Dict[str, Any]], comment_ratio: float) -> float:
        score = 40.0
        has_readme = any("readme" in f["name"].lower() for f in doc_files)
        if has_readme:
            score += 30.0
        if len(doc_files) > 1:
            score += 15.0
        if comment_ratio >= 0.10:
            score += 15.0
        elif comment_ratio >= 0.05:
            score += 7.5
        return min(100.0, round(score, 1))

    def _calc_complexity_score(self, files: List[Dict[str, Any]]) -> float:
        deep_nesting = sum(1 for f in files if f["max_indent"] >= 16)
        ratio = deep_nesting / max(len(files), 1)
        score = 100.0 - (ratio * 100.0)
        return max(40.0, min(100.0, round(score, 1)))

    def _calc_security_score(self, files: List[Dict[str, Any]]) -> float:
        flagged = sum(1 for f in files if f["has_suspicious_patterns"])
        penalty = min(50.0, flagged * 10.0)
        return round(100.0 - penalty, 1)

    def _score_to_grade(self, score: float) -> str:
        if score >= 85.0:
            return "A"
        if score >= 70.0:
            return "B"
        if score >= 55.0:
            return "C"
        if score >= 40.0:
            return "D"
        return "F"

    def _generate_highlights(
        self,
        score: float,
        test_ratio: float,
        comment_ratio: float,
        files: List[Dict[str, Any]]
    ) -> List[Dict[str, str]]:
        highlights = []
        if test_ratio < 0.2:
            highlights.append({
                "type": "warning",
                "title": "Low Test Ratio",
                "message": f"Test files represent only {round(test_ratio * 100, 1)}% of repository modules. Recommend expanding test coverage."
            })
        else:
            highlights.append({
                "type": "positive",
                "title": "Healthy Test Coverage Structure",
                "message": f"Detected dedicated test suites across {round(test_ratio * 100, 1)}% of modules."
            })

        large_files = [f["rel_path"] for f in files if f["code_lines"] > 400]
        if large_files:
            highlights.append({
                "type": "warning",
                "title": f"Large Modules ({len(large_files)})",
                "message": f"Found {len(large_files)} modules exceeding 400 lines of code (e.g. {large_files[0]}). Consider refactoring into cohesive submodules."
            })
        else:
            highlights.append({
                "type": "positive",
                "title": "Modular File Distribution",
                "message": "All source files are cleanly distributed under 400 LOC."
            })

        if comment_ratio < 0.05:
            highlights.append({
                "type": "info",
                "title": "Sparse Inline Documentation",
                "message": "Code-to-comment ratio is low (< 5%). Consider generating docstrings using RepoPilot Documentation Agent."
            })

        return highlights

    def _empty_repository_report(self) -> Dict[str, Any]:
        return {
            "health_score": 100.0,
            "grade": "A",
            "status": "Empty",
            "summary": {
                "total_files": 0, "total_lines": 0, "code_lines": 0,
                "comment_lines": 0, "blank_lines": 0, "test_files": 0,
                "doc_files": 0, "comment_to_code_ratio": 0.0, "test_to_source_ratio": 0.0
            },
            "category_scores": {
                "maintainability": 100.0, "testability": 100.0,
                "documentation": 100.0, "code_simplicity": 100.0, "security_hygiene": 100.0
            },
            "languages": {},
            "highlights": [{"type": "info", "title": "Empty Repository", "message": "No scanable code files discovered."}]
        }

