import os
import re
from pathlib import Path
from typing import Any, Dict, List


class TechnicalDebtAnalyzer:
    """
    Identifies technical debt, anti-patterns, code smells, and maintainability bottlenecks.
    Estimates remediation effort in developer hours.
    """

    EXCLUDED_DIRS = {
        ".git", "node_modules", "__pycache__", ".venv", "venv",
        "env", ".repopilot", "dist", "build", ".next", ".cache", "coverage"
    }

    def __init__(self, repository_path: str):
        self.repo_path = Path(repository_path).resolve()
        if not self.repo_path.exists() or not self.repo_path.is_dir():
            raise ValueError(f"Repository directory does not exist: {repository_path}")

    def analyze(self) -> Dict[str, Any]:
        debt_items: List[Dict[str, Any]] = []

        total_files_scanned = 0
        total_code_lines = 0

        for root, dirs, files in os.walk(self.repo_path):
            dirs[:] = [d for d in dirs if d not in self.EXCLUDED_DIRS and not d.startswith(".")]

            for fname in files:
                if fname.startswith("."):
                    continue

                fpath = Path(root) / fname
                ext = fpath.suffix.lower()
                if ext not in (".py", ".ts", ".tsx", ".js", ".jsx"):
                    continue

                try:
                    content = fpath.read_text(encoding="utf-8", errors="replace")
                except Exception:
                    continue

                total_files_scanned += 1
                rel_path = str(fpath.relative_to(self.repo_path)).replace("\\", "/")
                lines = content.splitlines()
                total_code_lines += len(lines)

                file_items = self._analyze_file(rel_path, lines)
                debt_items.extend(file_items)

        # Calculate estimated remediation hours
        hours_by_severity = {"high": 3.5, "medium": 1.5, "low": 0.5}
        total_hours = sum(hours_by_severity.get(item["severity"].lower(), 1.0) for item in debt_items)

        high_count = sum(1 for d in debt_items if d["severity"] == "High")
        med_count = sum(1 for d in debt_items if d["severity"] == "Medium")
        low_count = sum(1 for d in debt_items if d["severity"] == "Low")

        # Maintainability index heuristic (0 - 100)
        debt_density = len(debt_items) / max(total_code_lines / 100.0, 1.0)
        maintainability_index = max(10.0, min(100.0, round(100.0 - (debt_density * 12.0), 1)))

        return {
            "total_debt_items": len(debt_items),
            "estimated_effort_hours": round(total_hours, 1),
            "maintainability_index": maintainability_index,
            "debt_rating": "Low Debt" if total_hours < 8 else ("Moderate Debt" if total_hours < 25 else "High Debt"),
            "severity_breakdown": {
                "high": high_count,
                "medium": med_count,
                "low": low_count
            },
            "summary": {
                "files_scanned": total_files_scanned,
                "code_lines_analyzed": total_code_lines,
                "debt_density_per_100_loc": round(debt_density, 2)
            },
            "items": debt_items[:100]  # Return top 100 prioritized items
        }

    def _analyze_file(self, rel_path: str, lines: List[str]) -> List[Dict[str, Any]]:
        items = []

        # 1. Long File smell
        if len(lines) > 500:
            items.append({
                "file": rel_path,
                "line": 1,
                "type": "Large Module",
                "severity": "Medium",
                "message": f"Module length is {len(lines)} lines (exceeds recommended 500 LOC threshold).",
                "remediation": "Extract related functions or classes into cohesive submodule components."
            })

        current_func_name = None
        current_func_start = 0
        current_func_complexity = 0

        for idx, line in enumerate(lines, start=1):
            trimmed = line.strip()

            # 2. Tech Debt Annotations (TODO, FIXME, HACK)
            match_marker = re.search(r"\b(TODO|FIXME|HACK|XXX)\b(?::|\s)?\s*(.*)", trimmed, re.IGNORECASE)
            if match_marker:
                tag = match_marker.group(1).upper()
                detail = match_marker.group(2)[:100]
                items.append({
                    "file": rel_path,
                    "line": idx,
                    "type": f"{tag} Tag",
                    "severity": "High" if tag == "FIXME" else ("Medium" if tag == "HACK" else "Low"),
                    "message": f"Found {tag}: {detail or 'Unresolved technical debt note.'}",
                    "remediation": "Address and resolve the marked work item."
                })

            # 3. Deep nesting smell (> 16 space indentations)
            if line.strip():
                indent = len(line) - len(line.lstrip(" "))
                if indent >= 16:
                    items.append({
                        "file": rel_path,
                        "line": idx,
                        "type": "Deep Nesting",
                        "severity": "Medium",
                        "message": f"Deeply nested block detected (indent depth {indent // 4} levels).",
                        "remediation": "Refactor nested blocks using guard clauses or early returns."
                    })

            # 4. Function boundary & complexity detection
            func_def = re.match(r"^\s*(?:def|async def|function|const\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)\s*([a-zA-Z0-9_]+)?", line)
            if func_def:
                # Check previous function length
                if current_func_name and (idx - current_func_start) > 60:
                    items.append({
                        "file": rel_path,
                        "line": current_func_start,
                        "type": "Long Function",
                        "severity": "High" if (idx - current_func_start) > 100 else "Medium",
                        "message": f"Function `{current_func_name}` spans {idx - current_func_start} lines (> 60 LOC).",
                        "remediation": "Split large function into smaller, single-responsibility helper functions."
                    })
                current_func_name = func_def.group(1) or "anonymous_function"
                current_func_start = idx
                current_func_complexity = 1
            elif current_func_name:
                # Count branch complexity keywords
                if re.search(r"\b(if|elif|else|for|while|catch|switch|case)\b", trimmed):
                    current_func_complexity += 1

        # Check trailing function
        if current_func_name and (len(lines) - current_func_start) > 60:
            items.append({
                "file": rel_path,
                "line": current_func_start,
                "type": "Long Function",
                "severity": "Medium",
                "message": f"Function `{current_func_name}` spans {len(lines) - current_func_start} lines.",
                "remediation": "Split large function into smaller, single-responsibility helper functions."
            })

        return items

