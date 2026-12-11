import ast
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple


class DependencyExtractor:
    """
    Statically analyzes source code files (Python, TypeScript, JavaScript)
    in a repository to extract import declarations, resolving internal file dependencies
    and identifying external library dependencies.
    """

    EXCLUDED_DIRS = {
        ".git", "node_modules", "__pycache__", ".venv", "venv",
        "env", ".repopilot", "dist", "build", ".next", "coverage", ".cache"
    }

    SUPPORTED_EXTENSIONS = {
        ".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"
    }

    def __init__(self, repository_path: str):
        self.repo_path = Path(repository_path).resolve()
        if not self.repo_path.exists() or not self.repo_path.is_dir():
            raise ValueError(f"Repository directory does not exist: {repository_path}")

        # Index all file paths relative to repo root (normalized with forward slashes)
        self.files_map: Dict[str, Path] = {}
        self.files_no_ext: Dict[str, str] = {}
        self._build_file_index()

    def _build_file_index(self) -> None:
        """Indexes all relevant files in the repository for fast path resolution."""
        for root, dirs, fnames in os.walk(self.repo_path):
            dirs[:] = [d for d in dirs if d not in self.EXCLUDED_DIRS and not d.startswith(".")]

            for fname in fnames:
                fpath = Path(root) / fname
                ext = fpath.suffix.lower()
                if ext in self.SUPPORTED_EXTENSIONS or fname in ("package.json", "requirements.txt", "Dockerfile"):
                    rel = str(fpath.relative_to(self.repo_path)).replace("\\", "/")
                    self.files_map[rel] = fpath

                    # Map stem without extension for import resolution
                    base_rel = str(fpath.relative_to(self.repo_path).with_suffix("")).replace("\\", "/")
                    self.files_no_ext[base_rel] = rel

    def extract_all(self) -> Dict[str, Any]:
        """
        Extracts dependencies across all supported files in the repository.
        Returns a dict of file paths to their dependencies and detected external packages.
        """
        file_dependencies: Dict[str, Dict[str, Any]] = {}
        all_external_packages: Set[str] = set()

        for rel_path, abs_path in self.files_map.items():
            ext = abs_path.suffix.lower()
            if ext not in self.SUPPORTED_EXTENSIONS:
                continue

            try:
                content = abs_path.read_text(encoding="utf-8", errors="replace")
            except Exception:
                continue

            lines_count = len(content.splitlines())
            size_bytes = abs_path.stat().st_size

            if ext == ".py":
                internal_deps, external_deps = self._extract_python_imports(rel_path, abs_path, content)
            else:
                internal_deps, external_deps = self._extract_js_ts_imports(rel_path, abs_path, content)

            all_external_packages.update(external_deps)

            file_dependencies[rel_path] = {
                "path": rel_path,
                "name": abs_path.name,
                "extension": ext,
                "size_bytes": size_bytes,
                "lines_count": lines_count,
                "internal_dependencies": sorted(list(internal_deps)),
                "external_dependencies": sorted(list(external_deps)),
            }

        return {
            "files": file_dependencies,
            "external_packages": sorted(list(all_external_packages))
        }

    # -------------------------------------------------------------
    # Python Import Extraction
    # -------------------------------------------------------------
    def _extract_python_imports(
        self, rel_path: str, abs_path: Path, content: str
    ) -> Tuple[Set[str], Set[str]]:
        internal_deps: Set[str] = set()
        external_deps: Set[str] = set()
        file_dir = abs_path.parent

        try:
            tree = ast.parse(content, filename=str(abs_path))
        except SyntaxError:
            # Fallback to regex if syntax error exists in AST parsing
            return self._extract_python_imports_regex(rel_path, abs_path, content)

        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    pkg_name = alias.name.split(".")[0]
                    resolved = self._resolve_python_module(pkg_name, alias.name, file_dir)
                    if resolved and resolved != rel_path:
                        internal_deps.add(resolved)
                    elif not resolved:
                        external_deps.add(pkg_name)

            elif isinstance(node, ast.ImportFrom):
                module = node.module or ""
                level = node.level or 0

                if level > 0:
                    # Relative import (e.g. from . import utils, from ..models import User)
                    resolved = self._resolve_python_relative(level, module, file_dir)
                    if resolved and resolved != rel_path:
                        internal_deps.add(resolved)
                    else:
                        # Try matching children in module
                        for alias in node.names:
                            child_mod = f"{module}.{alias.name}" if module else alias.name
                            child_resolved = self._resolve_python_relative(level, child_mod, file_dir)
                            if child_resolved and child_resolved != rel_path:
                                internal_deps.add(child_resolved)
                else:
                    pkg_name = module.split(".")[0]
                    resolved = self._resolve_python_module(pkg_name, module, file_dir)
                    if resolved and resolved != rel_path:
                        internal_deps.add(resolved)
                    elif not resolved:
                        external_deps.add(pkg_name)

        return internal_deps, external_deps

    def _extract_python_imports_regex(
        self, rel_path: str, abs_path: Path, content: str
    ) -> Tuple[Set[str], Set[str]]:
        internal_deps: Set[str] = set()
        external_deps: Set[str] = set()
        file_dir = abs_path.parent

        # Regex for 'import foo' and 'from foo import bar'
        import_patterns = [
            r'^\s*import\s+([a-zA-Z0-9_\.,\s]+)',
            r'^\s*from\s+([a-zA-Z0-9_\.]+)\s+import'
        ]

        for line in content.splitlines():
            for pat in import_patterns:
                match = re.match(pat, line)
                if match:
                    raw_mod = match.group(1).strip()
                    for mod in raw_mod.split(","):
                        mod = mod.strip().split(" ")[0].split(".")[0]
                        if not mod:
                            continue
                        resolved = self._resolve_python_module(mod, mod, file_dir)
                        if resolved and resolved != rel_path:
                            internal_deps.add(resolved)
                        elif not resolved:
                            external_deps.add(mod)

        return internal_deps, external_deps

    def _resolve_python_module(self, pkg_name: str, full_mod: str, file_dir: Path) -> str:
        """Checks if a python module resolves to an internal repository file."""
        mod_as_path = full_mod.replace(".", "/")
        pkg_as_path = pkg_name.replace(".", "/")

        candidates = [
            f"{mod_as_path}.py",
            f"{mod_as_path}/__init__.py",
            f"{pkg_as_path}.py",
            f"{pkg_as_path}/__init__.py",
        ]

        # Check relative to file directory
        for cand in candidates:
            cand_path = (file_dir / cand).resolve()
            if cand_path.exists() and cand_path.is_file():
                try:
                    rel = str(cand_path.relative_to(self.repo_path)).replace("\\", "/")
                    if rel in self.files_map:
                        return rel
                except ValueError:
                    pass

        # Check relative to repository root
        for cand in candidates:
            if cand in self.files_map:
                return cand

        # Check if any file in files_no_ext matches mod_as_path or pkg_as_path
        if mod_as_path in self.files_no_ext:
            return self.files_no_ext[mod_as_path]
        if pkg_as_path in self.files_no_ext:
            return self.files_no_ext[pkg_as_path]

        # Scan for partial path match in indexed files
        for rel in self.files_map:
            if rel.endswith(f"/{mod_as_path}.py") or rel.endswith(f"/{pkg_as_path}.py"):
                return rel

        return ""

    def _resolve_python_relative(self, level: int, module: str, file_dir: Path) -> str:
        """Resolves relative python imports (level indicates number of dots)."""
        target_dir = file_dir
        for _ in range(level - 1):
            target_dir = target_dir.parent

        mod_path = module.replace(".", "/")
        candidates = []
        if mod_path:
            candidates.extend([
                (target_dir / f"{mod_path}.py"),
                (target_dir / mod_path / "__init__.py")
            ])
        else:
            candidates.append(target_dir / "__init__.py")

        for cand in candidates:
            resolved = cand.resolve()
            if resolved.exists() and resolved.is_file():
                try:
                    rel = str(resolved.relative_to(self.repo_path)).replace("\\", "/")
                    if rel in self.files_map:
                        return rel
                except ValueError:
                    pass

        return ""

    # -------------------------------------------------------------
    # TypeScript / JavaScript Import Extraction
    # -------------------------------------------------------------
    def _extract_js_ts_imports(
        self, rel_path: str, abs_path: Path, content: str
    ) -> Tuple[Set[str], Set[str]]:
        internal_deps: Set[str] = set()
        external_deps: Set[str] = set()
        file_dir = abs_path.parent

        # Regex for ES imports, dynamic imports, export from, and require
        patterns = [
            r"""(?:import|export)\s+(?:[\w*\s{},]*\s+from\s+)?['"]([^'"]+)['"]""",
            r"""import\s*\(\s*['"]([^'"]+)['"]\s*\)""",
            r"""require\s*\(\s*['"]([^'"]+)['"]\s*\)""",
        ]

        import_targets: Set[str] = set()
        for pat in patterns:
            for match in re.finditer(pat, content):
                import_targets.add(match.group(1).strip())

        for target in import_targets:
            if not target:
                continue

            if target.startswith("./") or target.startswith("../") or target.startswith("/"):
                # Internal relative import
                resolved = self._resolve_js_ts_relative(target, file_dir)
                if resolved and resolved != rel_path:
                    internal_deps.add(resolved)
            elif target.startswith("@/") or target.startswith("~/"):
                # Common path aliases
                resolved = self._resolve_js_ts_alias(target)
                if resolved and resolved != rel_path:
                    internal_deps.add(resolved)
            else:
                # Could be internal module or external npm package
                resolved = self._resolve_js_ts_bare(target)
                if resolved and resolved != rel_path:
                    internal_deps.add(resolved)
                else:
                    # External package (e.g., 'react', '@types/node', 'lodash/get')
                    pkg_name = target.split("/")[0]
                    if target.startswith("@") and "/" in target:
                        pkg_name = "/".join(target.split("/")[:2])
                    external_deps.add(pkg_name)

        return internal_deps, external_deps

    def _resolve_js_ts_relative(self, target: str, file_dir: Path) -> str:
        """Resolves relative JS/TS imports with extension and index guessing."""
        raw_target = target.lstrip("/")
        base_path = file_dir / raw_target

        extensions = ["", ".ts", ".tsx", ".js", ".jsx", ".d.ts", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"]

        for ext in extensions:
            cand = Path(str(base_path) + ext).resolve()
            if cand.exists() and cand.is_file():
                try:
                    rel = str(cand.relative_to(self.repo_path)).replace("\\", "/")
                    if rel in self.files_map:
                        return rel
                except ValueError:
                    pass

        return ""

    def _resolve_js_ts_alias(self, target: str) -> str:
        """Resolves alias imports like @/components/..."""
        sub = target[2:]  # Remove @/ or ~/
        candidates = [
            f"src/{sub}",
            sub,
            f"frontend/src/{sub}",
            f"backend/src/{sub}"
        ]

        extensions = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"]
        for cand in candidates:
            for ext in extensions:
                test_path = cand + ext
                if test_path in self.files_map:
                    return test_path
                if test_path in self.files_no_ext:
                    return self.files_no_ext[test_path]

        return ""

    def _resolve_js_ts_bare(self, target: str) -> str:
        """Resolves bare specifiers that might point to repository files or folders."""
        extensions = [".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"]
        for ext in [""] + extensions:
            cand = target + ext
            if cand in self.files_map:
                return cand
            if cand in self.files_no_ext:
                return self.files_no_ext[cand]

        return ""

