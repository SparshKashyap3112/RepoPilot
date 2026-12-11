import json
import unittest
from unittest.mock import Mock

from agents.agent_state import AgentState
from agents.coding.coding_agent import CodingAgent


class TestCodingAgent(unittest.TestCase):

    def setUp(self):

        self.valid_response = {
            "summary": "Add empty password validation",
            "changes": [
                {
                    "file_path": "auth/login.py",
                    "change_type": "modify",
                    "explanation": "Reject empty passwords",
                    "original_code": "if password is None:",
                    "proposed_code": (
                        "if not password:\n"
                        "    raise ValueError('Password cannot be empty')"
                    )
                }
            ]
        }

        self.mock_llm = Mock()

        self.mock_llm.generate_response.return_value = json.dumps(
            self.valid_response
        )

        self.agent = CodingAgent(llm=self.mock_llm)

        self.state = AgentState.create(
            user_request="Add empty password validation",
            repository_id="test_repository"
        )

        self.state.update_context(
            "execution_plan",
            {
                "task_summary": "Add empty password validation",
                "steps": []
            }
        )

        self.state.update_context(
            "research_results",
            {
                "results": [
                    {
                        "content": "if password is None:",
                        "metadata": {
                            "relative_path": "auth/login.py",
                            "start_line": 10,
                            "end_line": 12
                        }
                    }
                ]
            }
        )

    def test_valid_code_proposal(self):

        result = self.agent.run(self.state)

        self.assertEqual(result["total_changes"], 1)

        self.assertEqual(
            result["changes"][0]["file_path"],
            "auth/login.py"
        )

        self.assertEqual(result["status"], "proposed")

    def test_proposal_saved_in_shared_state(self):

        self.agent.run(self.state)

        self.assertIn(
            "code_proposal",
            self.state.context
        )

        self.assertFalse(
            self.state.context["code_proposal"]["applied"]
        )

    def test_invalid_json_rejected(self):

        self.mock_llm.generate_response.return_value = "Not JSON"

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_missing_summary_rejected(self):

        invalid_response = self.valid_response.copy()
        del invalid_response["summary"]

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_response
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_empty_changes_rejected(self):

        invalid_response = self.valid_response.copy()
        invalid_response["changes"] = []

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_response
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_path_traversal_rejected(self):

        invalid_response = self.valid_response.copy()

        invalid_response["changes"][0]["file_path"] = (
            "../../outside.py"
        )

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_response
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_absolute_path_rejected(self):

        invalid_response = self.valid_response.copy()

        invalid_response["changes"][0]["file_path"] = (
            "C:\\Users\\outside.py"
        )

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_response
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_unknown_change_type_rejected(self):

        invalid_response = self.valid_response.copy()

        invalid_response["changes"][0]["change_type"] = (
            "execute"
        )

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_response
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_empty_proposed_code_rejected(self):

        invalid_response = self.valid_response.copy()

        invalid_response["changes"][0]["proposed_code"] = ""

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_response
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_missing_execution_plan_rejected(self):

        self.state.context.pop("execution_plan")

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_missing_research_results_rejected(self):

        self.state.context.pop("research_results")

        with self.assertRaises(ValueError):
            self.agent.run(self.state)


if __name__ == "__main__":
    unittest.main()
