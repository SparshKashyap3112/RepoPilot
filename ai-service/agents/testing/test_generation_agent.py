import json
import re
from pathlib import Path
from typing import Any, Optional

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from chatbot.llm import LLM


class TestGenerationAgent(BaseAgent):
    """
    Analyzes requested changes or source files and generates structured,
    framework-compliant unit and integration test suites.
    Does not modify repository files directly.
    """

    def __init__(self, llm: Optional[LLM] = None, repository_path: Optional[str] = None):
        super().__init__(name="TestGenerationAgent", llm=llm or LLM())
        self.repository_path = Path(repository_path) if repository_path else None

    def detect_framework(self, repo_dir: Optional[Path] = None) -> str:
        base = repo_dir or self.repository_path or Path(".")

        # Python framework detection
        if (base / "pytest.ini").exists() or (base / "pyproject.toml").exists():
            return "pytest"
        python_files = list(base.glob("**/*.py"))
        if any("test" in f.name.lower() for f in python_files[:50]):
            return "unittest"

        # JavaScript/TypeScript framework detection
        pkg_json = base / "package.json"
        if pkg_json.exists():
            try:
                pkg_data = json.loads(pkg_json.read_text(encoding="utf-8"))
                deps = {
                    **pkg_data.get("dependencies", {}),
                    **pkg_data.get("devDependencies", {})
                }
                if "vitest" in deps:
                    return "vitest"
                if "jest" in deps:
                    return "jest"
            except Exception:
                pass
            return "jest"

        return "unittest"

    def _determine_test_file_path(self, target_file: str, framework: str) -> str:
        norm_path = target_file.replace("\\", "/")
        path_obj = Path(norm_path)
        base_name = path_obj.stem
        ext = path_obj.suffix or ".py"

        if ext == ".py":
            return f"tests/test_{base_name}.py"
        elif ext in [".ts", ".tsx", ".js", ".jsx"]:
            return f"tests/{base_name}.test{ext}"
        return f"tests/test_{base_name}{ext}"

    def generate_tests(
        self,
        target_file: str,
        source_code: str,
        framework: Optional[str] = None,
        context_notes: str = ""
    ) -> dict[str, Any]:
        if not source_code or not source_code.strip():
            raise ValueError("Target source code cannot be empty.")

        framework = framework or self.detect_framework()
        test_file_path = self._determine_test_file_path(target_file, framework)

        prompt = f"""
You are RepoPilot's expert Test Generation Agent.
Your mission is to generate a comprehensive, production-ready unit test suite for the provided source code.

TARGET FILE:
{target_file}

TEST FRAMEWORK:
{framework}

CONTEXT & GOALS:
{context_notes or 'Thorough test coverage of functions, happy paths, and edge cases.'}

TARGET SOURCE CODE:
{source_code}

INSTRUCTIONS:
1. Follow standard conventions for {framework}.
2. Cover positive cases, boundary conditions, invalid inputs, and error handling.
3. Keep test functions self-contained, clean, and well-structured.
4. Output valid JSON with this exact schema:
{{
    "framework": "{framework}",
    "test_file_path": "{test_file_path}",
    "summary": "Brief summary of tests generated",
    "test_cases": [
        {{
            "name": "test_example",
            "description": "Validates proper error handling when input is empty",
            "type": "unit"
        }}
    ],
    "test_code": "Complete executable test file source code as a single string"
}}
"""
        response = self.llm.generate_response(prompt)
        parsed = self._parse_json_response(response, framework, test_file_path)
        return parsed

    def _parse_json_response(self, response: str, framework: str, test_file_path: str) -> dict[str, Any]:
        cleaned = response.strip()
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)

        try:
            data = json.loads(cleaned)
            if isinstance(data, dict) and "test_code" in data:
                return data
        except Exception:
            pass

        # Fallback: synthesize structured output if model returned raw test code
        test_code = cleaned
        test_names = re.findall(r"def (test_\w+)", test_code) or re.findall(r"it\(['\"]([^'\"]+)['\"]", test_code)
        test_cases = [
            {"name": name, "description": f"Test case for {name}", "type": "unit"}
            for name in test_names
        ]

        return {
            "framework": framework,
            "test_file_path": test_file_path,
            "summary": f"Generated {len(test_cases)} test cases using {framework}.",
            "test_cases": test_cases,
            "test_code": test_code
        }

    def run(self, state: AgentState) -> dict[str, Any]:
        target_file = "app.py"
        source_code = ""
        context_notes = state.user_request

        # Extract from code_proposal if available
        proposal = state.context.get("code_proposal")
        if isinstance(proposal, dict) and proposal.get("changes"):
            first_change = proposal["changes"][0]
            target_file = first_change.get("file_path", "app.py")
            source_code = first_change.get("proposed_code") or first_change.get("original_code", "")

        # Fallback to reading file from repository_path if source_code is empty
        if not source_code and self.repository_path:
            candidate = (self.repository_path / target_file)
            if candidate.exists() and candidate.is_file():
                source_code = candidate.read_text(encoding="utf-8")

        if not source_code:
            source_code = f"# Source module for {target_file}\ndef execute(data):\n    return True\n"

        framework = self.detect_framework()
        result = self.generate_tests(
            target_file=target_file,
            source_code=source_code,
            framework=framework,
            context_notes=context_notes
        )

        state.update_context("test_generation", result)
        return result

