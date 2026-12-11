import unittest
import tempfile
from pathlib import Path
from unittest.mock import MagicMock

from agents.agent_state import AgentState
from agents.testing.test_generation_agent import TestGenerationAgent
from agents.testing.test_execution_agent import TestExecutionAgent
from agents.testing.test_analysis_agent import TestAnalysisAgent
from agents.documentation.documentation_agent import DocumentationAgent
from agents.testing.testing_workflow_orchestrator import TestingWorkflowOrchestrator


class TestPhase6Agents(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.repo_path = Path(self.temp_dir.name)

        # Create sample files
        self.app_file = self.repo_path / "app.py"
        self.app_file.write_text("def add(a, b):\n    return a + b\n", encoding="utf-8")

        self.mock_llm = MagicMock()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_test_generation_agent(self):
        self.mock_llm.generate_response.return_value = """{
            "framework": "unittest",
            "test_file_path": "tests/test_app.py",
            "summary": "Generated tests for add function",
            "test_cases": [{"name": "test_add", "description": "Tests basic addition", "type": "unit"}],
            "test_code": "import unittest\\nfrom app import add\\nclass TestApp(unittest.TestCase):\\n    def test_add(self):\\n        self.assertEqual(add(1, 2), 3)"
        }"""
        agent = TestGenerationAgent(llm=self.mock_llm, repository_path=str(self.repo_path))
        state = AgentState.create("Generate tests for app.py", "repo_test")
        result = agent.execute(state)

        self.assertTrue(result["success"])
        self.assertEqual(result["result"]["framework"], "unittest")
        self.assertEqual(result["result"]["test_cases"][0]["name"], "test_add")
        self.assertIn("test_generation", state.context)

    def test_test_execution_agent_security_validation(self):
        agent = TestExecutionAgent(repository_path=str(self.repo_path))

        # Command allowlist test
        valid_cmd = agent.build_test_command("unittest")
        self.assertTrue(agent._validate_command(valid_cmd))

        # Rejection of malicious command with shell operator
        malicious_cmd = ["python", "-m", "unittest; rm -rf /"]
        self.assertFalse(agent._validate_command(malicious_cmd))

        # Rejection of unallowlisted executable
        unallowlisted = ["bash", "-c", "echo test"]
        self.assertFalse(agent._validate_command(unallowlisted))

    def test_test_execution_agent_run(self):
        # Create a passing unittest in the repository
        test_file = self.repo_path / "test_app.py"
        test_file.write_text("""import unittest
from app import add
class TestApp(unittest.TestCase):
    def test_add(self):
        self.assertEqual(add(2, 3), 5)
if __name__ == '__main__':
    unittest.main()
""", encoding="utf-8")

        agent = TestExecutionAgent(repository_path=str(self.repo_path))
        result = agent.execute_tests(framework="unittest", test_file="test_app.py")

        self.assertTrue(result["passed"])
        self.assertEqual(result["exit_code"], 0)
        self.assertEqual(result["failed_tests"], 0)

    def test_test_analysis_agent(self):
        mock_failure_exec = {
            "passed": False,
            "failed_tests": 1,
            "stdout": "FAIL: test_div\\nZeroDivisionError: division by zero",
            "stderr": "",
            "failures": [{"test_name": "test_div", "message": "ZeroDivisionError"}],
            "command": "python -m unittest test_app.py"
        }

        self.mock_llm.generate_response.return_value = """{
            "has_failures": true,
            "failures_analyzed": 1,
            "root_causes": [{
                "test_name": "test_div",
                "file": "app.py",
                "likely_cause": "Division by zero without guard check",
                "suggested_fix": "Add if b == 0: raise ValueError"
            }],
            "analysis_summary": "Handled division by zero in app.py",
            "recommended_action": "Update app.py"
        }"""
        agent = TestAnalysisAgent(llm=self.mock_llm)
        analysis = agent.analyze_failures(mock_failure_exec)

        self.assertTrue(analysis["has_failures"])
        self.assertEqual(len(analysis["root_causes"]), 1)
        self.assertEqual(analysis["root_causes"][0]["test_name"], "test_div")

    def test_documentation_agent(self):
        self.mock_llm.generate_response.return_value = """{
            "doc_type": "readme",
            "target_file": "README.md",
            "title": "RepoPilot App",
            "summary": "Technical documentation",
            "sections": [{"heading": "Overview", "content": "Overview text"}],
            "mermaid_diagram": "graph TD\\nA-->B",
            "content": "# RepoPilot App\\nOverview text"
        }"""
        agent = DocumentationAgent(llm=self.mock_llm, repository_path=str(self.repo_path))
        state = AgentState.create("Generate documentation", "repo_test")
        result = agent.execute(state)

        self.assertTrue(result["success"])
        self.assertEqual(result["result"]["target_file"], "README.md")
        self.assertIn("Overview text", result["result"]["content"])

    def test_testing_workflow_orchestrator(self):
        orchestrator = TestingWorkflowOrchestrator(
            repository_path=str(self.repo_path),
            llm=self.mock_llm
        )
        self.mock_llm.generate_response.return_value = """{
            "framework": "unittest",
            "test_file_path": "tests/test_app.py",
            "summary": "Generated tests",
            "test_cases": [],
            "test_code": "# test code"
        }"""
        res = orchestrator.run_test_workflow(
            user_request="Generate and run tests for app.py",
            repository_id="repo_test",
            target_file="app.py",
            execute_existing=False
        )
        self.assertTrue(res["success"])
        self.assertEqual(res["status"], "completed")


if __name__ == "__main__":
    unittest.main()

