import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List


class DependencyAnalyzer:
    """
    Parses manifest files (requirements.txt, package.json, pyproject.toml)
    to report dependency inventory, version pinning, security risks, and hygiene scores.
    """

    EXCLUDED_DIRS = {
        ".git", "node_modules", "__pycache__", ".venv", "venv",
        "env", ".repopilot", "dist", "build"
    }

    def __init__(self, repository_path: str):
        self.repo_path = Path(repository_path).resolve()
        if not self.repo_path.exists() or not self.repo_path.is_dir():
            raise ValueError(f"Repository directory does not exist: {repository_path}")

    def analyze(self) -> Dict[str, Any]:
        manifests = self._find_manifests()
        all_dependencies: List[Dict[str, Any]] = []

        for m in manifests:
            if m["type"] == "npm":
                all_dependencies.extend(self._parse_package_json(m["path"], m["rel_path"]))
            elif m["type"] == "python_requirements":
                all_dependencies.extend(self._parse_requirements_txt(m["path"], m["rel_path"]))
            elif m["type"] == "python_pyproject":
                all_dependencies.extend(self._parse_pyproject(m["path"], m["rel_path"]))

        total_deps = len(all_dependencies)
        prod_deps = sum(1 for d in all_dependencies if d.get("category") == "production")
        dev_deps = sum(1 for d in all_dependencies if d.get("category") == "development")
        unpinned = sum(1 for d in all_dependencies if d.get("is_unpinned", False))

        # Dependency hygiene score (0 - 100)
        unpinned_ratio = (unpinned / max(total_deps, 1)) if total_deps > 0 else 0.0
        hygiene_score = round(max(30.0, 100.0 - (unpinned_ratio * 70.0)), 1) if total_deps > 0 else 100.0

        ecosystems = list({d["ecosystem"] for d in all_dependencies})

        return {
            "total_dependencies": total_deps,
            "production_dependencies": prod_deps,
            "development_dependencies": dev_deps,
            "unpinned_dependencies": unpinned,
            "hygiene_score": hygiene_score,
            "ecosystems": ecosystems,
            "manifest_files": [m["rel_path"] for m in manifests],
            "dependencies": all_dependencies[:150]  # Cap response list
        }

    def _find_manifests(self) -> List[Dict[str, Any]]:
        manifests = []
        for root, dirs, files in os.walk(self.repo_path):
            dirs[:] = [d for d in dirs if d not in self.EXCLUDED_DIRS and not d.startswith(".")]

            for fname in files:
                fpath = Path(root) / fname
                rel = str(fpath.relative_to(self.repo_path)).replace("\\", "/")

                if fname == "package.json":
                    manifests.append({"type": "npm", "path": fpath, "rel_path": rel})
                elif fname.endswith("requirements.txt") or fname == "requirements.in":
                    manifests.append({"type": "python_requirements", "path": fpath, "rel_path": rel})
                elif fname == "pyproject.toml":
                    manifests.append({"type": "python_pyproject", "path": fpath, "rel_path": rel})

        return manifests

    def _parse_package_json(self, fpath: Path, rel_path: str) -> List[Dict[str, Any]]:
        deps = []
        try:
            data = json.loads(fpath.read_text(encoding="utf-8"))
        except Exception:
            return deps

        # Production dependencies
        prod = data.get("dependencies", {})
        if isinstance(prod, dict):
            for name, spec in prod.items():
                is_unpinned = spec in ("*", "latest") or spec.startswith(">")
                deps.append({
                    "name": name,
                    "version_spec": str(spec),
                    "ecosystem": "npm",
                    "category": "production",
                    "manifest": rel_path,
                    "is_unpinned": is_unpinned
                })

        # Dev dependencies
        dev = data.get("devDependencies", {})
        if isinstance(dev, dict):
            for name, spec in dev.items():
                is_unpinned = spec in ("*", "latest") or spec.startswith(">")
                deps.append({
                    "name": name,
                    "version_spec": str(spec),
                    "ecosystem": "npm",
                    "category": "development",
                    "manifest": rel_path,
                    "is_unpinned": is_unpinned
                })

        return deps

    def _parse_requirements_txt(self, fpath: Path, rel_path: str) -> List[Dict[str, Any]]:
        deps = []
        try:
            content = fpath.read_text(encoding="utf-8")
        except Exception:
            return deps

        for line in content.splitlines():
            line = line.strip()
            if not line or line.startswith("#") or line.startswith("-r"):
                continue

            # Parse package and spec
            match = re.match(r"^([a-zA-Z0-9_\-\.]+)\s*([=><~^!].*)?$", line)
            if match:
                name = match.group(1)
                spec = match.group(2) or "unpinned"
                is_unpinned = spec == "unpinned" or spec.startswith(">")
                deps.append({
                    "name": name,
                    "version_spec": spec,
                    "ecosystem": "PyPI",
                    "category": "production",
                    "manifest": rel_path,
                    "is_unpinned": is_unpinned
                })

        return deps

    def _parse_pyproject(self, fpath: Path, rel_path: str) -> List[Dict[str, Any]]:
        deps = []
        try:
            content = fpath.read_text(encoding="utf-8")
        except Exception:
            return deps

        in_dependencies_section = False
        for line in content.splitlines():
            trimmed = line.strip()
            if trimmed.startswith("[") and "dependencies" in trimmed:
                in_dependencies_section = True
                continue
            elif trimmed.startswith("["):
                in_dependencies_section = False

            if in_dependencies_section and trimmed.startswith('"'):
                dep_str = trimmed.strip('",')
                match = re.match(r"^([a-zA-Z0-9_\-\.]+)\s*([=><~^!].*)?$", dep_str)
                if match:
                    name = match.group(1)
                    spec = match.group(2) or "unpinned"
                    deps.append({
                        "name": name,
                        "version_spec": spec,
                        "ecosystem": "PyPI",
                        "category": "production",
                        "manifest": rel_path,
                        "is_unpinned": spec == "unpinned"
                    })

        return deps

