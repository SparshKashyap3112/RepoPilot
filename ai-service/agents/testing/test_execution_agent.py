import os
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Optional

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState


class TestExecutionAgent(BaseAgent):
    """
    Executes repository tests in a sandboxed, allowlisted subprocess.
    Captures stdout, stderr, exit code, and parses structured test results.
    """

    ALLOWED_EXECUTABLES = {
        "python",
        "pytest",
        "npm",
        "npx",
        "node"
    }

    def __init__(self, repository_path: Optional[str] = None, timeout_seconds: int = 30):
        super().__init__(name="TestExecutionAgent")
        self.repository_path = Path(repository_path).resolve() if repository_path else Path(".").resolve()
        self.timeout_seconds = timeout_seconds

    def detect_framework(self) -> str:
        if (self.repository_path / "pytest.ini").exists() or (self.repository_path / "pyproject.toml").exists():
            return "pytest"
        if list(self.repository_path.glob("**/test_*.py")):
            return "unittest"
        pkg_json = self.repository_path / "package.json"
        if pkg_json.exists():
            return "jest"
        return "unittest"

    def build_test_command(self, framework: str, test_file: Optional[str] = None) -> list[str]:
        py_exe = sys.executable

        if framework == "pytest":
            if test_file:
                return [py_exe, "-m", "pytest", test_file]
            return [py_exe, "-m", "pytest"]

        elif framework == "unittest":
            if test_file:
                return [py_exe, "-m", "unittest", test_file]
            # Discover in tests/ or root
            search_dir = "tests" if (self.repository_path / "tests").is_dir() else "."
            return [py_exe, "-m", "unittest", "discover", "-s", search_dir, "-p", "test_*.py"]

        elif framework in ["jest", "vitest"]:
            # On Windows npm/npx is npm.cmd
            npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
            return [npm_cmd, "test"]

        # Default fallback
        return [py_exe, "-m", "unittest", "discover"]

    def _validate_command(self, cmd: list[str]) -> bool:
        if not cmd or not isinstance(cmd, list):
            return False
        base_cmd = Path(cmd[0]).stem.lower()
        if base_cmd not in self.ALLOWED_EXECUTABLES:
            return False
        # Prevent shell redirection or chaining attempts in arguments
        forbidden = [";", "&&", "||", "|", ">", "<", "`", "$"]
        for arg in cmd:
            if any(char in arg for char in forbidden):
                return False
        return True

    def execute_tests(
        self,
        framework: Optional[str] = None,
        test_file: Optional[str] = None,
        timeout: Optional[int] = None
    ) -> dict[str, Any]:
        framework = framework or self.detect_framework()
        cmd = self.build_test_command(framework, test_file)

        if not self._validate_command(cmd):
            raise ValueError(f"Security violation: Command '{cmd}' is not in the allowlist.")

        timeout_sec = timeout or self.timeout_seconds
        start_time = time.time()

        try:
            env = os.environ.copy()
            # Ensure repository is in PYTHONPATH
            existing_pythonpath = env.get("PYTHONPATH", "")
            env["PYTHONPATH"] = f"{self.repository_path}{os.pathsep}{existing_pythonpath}" if existing_pythonpath else str(self.repository_path)

            process = subprocess.run(
                cmd,
                cwd=str(self.repository_path),
                capture_output=True,
                text=True,
                timeout=timeout_sec,
                shell=False,
                env=env
            )
            elapsed = round(time.time() - start_time, 3)
            stdout = process.stdout
            stderr = process.stderr
            exit_code = process.returncode

        except subprocess.TimeoutExpired as exc:
            elapsed = round(time.time() - start_time, 3)
            return {
                "framework": framework,
                "command": " ".join(cmd),
                "exit_code": -1,
                "passed": False,
                "total_tests": 0,
                "passed_tests": 0,
                "failed_tests": 1,
                "failures": [{"test_name": "timeout", "message": f"Execution timed out after {timeout_sec}s"}],
                "stdout": exc.stdout or "",
                "stderr": exc.stderr or f"Timed out after {timeout_sec}s",
                "execution_time_seconds": elapsed,
                "error": f"Execution timed out after {timeout_sec}s"
            }

        except Exception as error:
            elapsed = round(time.time() - start_time, 3)
            return {
                "framework": framework,
                "command": " ".join(cmd),
                "exit_code": 1,
                "passed": False,
                "total_tests": 0,
                "passed_tests": 0,
                "failed_tests": 1,
                "failures": [{"test_name": "error", "message": str(error)}],
                "stdout": "",
                "stderr": str(error),
                "execution_time_seconds": elapsed,
                "error": str(error)
            }

        # Parse output
        parsed = self._parse_output(framework, stdout, stderr, exit_code)
        parsed["command"] = " ".join(cmd)
        parsed["execution_time_seconds"] = elapsed
        parsed["stdout"] = stdout
        parsed["stderr"] = stderr
        return parsed

    def _parse_output(self, framework: str, stdout: str, stderr: str, exit_code: int) -> dict[str, Any]:
        combined = f"{stdout}\n{stderr}"
        total_tests = 0
        passed_tests = 0
        failed_tests = 0
        failures: list[dict[str, str]] = []

        if framework == "unittest":
            # e.g. "Ran 5 tests in 0.10s"
            ran_match = re.search(r"Ran (\d+) test[s]?", combined)
            if ran_match:
                total_tests = int(ran_match.group(1))

            if "OK" in combined and exit_code == 0:
                passed_tests = total_tests
                failed_tests = 0
            else:
                fail_match = re.search(r"FAILED \((?:failures=(\d+))?(?:, )?(?:errors=(\d+))?\)", combined)
                if fail_match:
                    f_count = int(fail_match.group(1) or 0)
                    e_count = int(fail_match.group(2) or 0)
                    failed_tests = f_count + e_count
                    passed_tests = max(0, total_tests - failed_tests)
                elif exit_code != 0:
                    failed_tests = 1

            # Extract failure names
            fail_blocks = re.findall(r"FAIL: (test_\w+)|ERROR: (test_\w+)", combined)
            for f_name, e_name in fail_blocks:
                name = f_name or e_name
                failures.append({"test_name": name, "message": f"Test failed or errored: {name}"})

        elif framework == "pytest":
            # e.g. "5 passed, 1 failed in 0.20s"
            pass_match = re.search(r"(\d+) passed", combined)
            fail_match = re.search(r"(\d+) failed", combined)
            if pass_match:
                passed_tests = int(pass_match.group(1))
            if fail_match:
                failed_tests = int(fail_match.group(1))
            total_tests = passed_tests + failed_tests

        elif framework in ["jest", "vitest"]:
            pass_match = re.search(r"(\d+) passed", combined)
            fail_match = re.search(r"(\d+) failed", combined)
            if pass_match:
                passed_tests = int(pass_match.group(1))
            if fail_match:
                failed_tests = int(fail_match.group(1))
            total_tests = passed_tests + failed_tests

        # Fallback if unparsed
        if total_tests == 0 and exit_code == 0:
            total_tests = 1
            passed_tests = 1
        elif total_tests == 0 and exit_code != 0:
            total_tests = 1
            failed_tests = 1

        return {
            "framework": framework,
            "exit_code": exit_code,
            "passed": exit_code == 0,
            "total_tests": total_tests,
            "passed_tests": passed_tests,
            "failed_tests": failed_tests,
            "failures": failures
        }

    def run(self, state: AgentState) -> dict[str, Any]:
        test_file = None
        gen_data = state.context.get("test_generation")
        if isinstance(gen_data, dict) and gen_data.get("test_file_path"):
            test_file = gen_data.get("test_file_path")

        result = self.execute_tests(test_file=test_file)
        state.update_context("test_execution", result)
        return result

