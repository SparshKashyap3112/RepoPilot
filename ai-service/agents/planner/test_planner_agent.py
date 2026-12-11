import json
import unittest
from unittest.mock import Mock

from agents.agent_state import AgentState
from agents.planner.planner_agent import PlannerAgent


class TestPlannerAgent(unittest.TestCase):

    def setUp(self):

        self.valid_plan = {
            "task_summary": "Fix authentication bug",
            "task_type": "bug_fix",
            "complexity": "medium",
            "required_agents": [
                "ResearchAgent",
                "CodingAgent",
                "ReviewerAgent",
                "TestingAgent"
            ],
            "steps": [
                {
                    "step": 1,
                    "description": "Research authentication code",
                    "agent": "ResearchAgent",
                    "expected_result": "Relevant code identified"
                },
                {
                    "step": 2,
                    "description": "Implement the fix",
                    "agent": "CodingAgent",
                    "expected_result": "Bug fixed"
                }
            ],
            "expected_outcome": "Authentication works correctly",
            "risks": []
        }

        self.mock_llm = Mock()

        self.mock_llm.generate_response.return_value = json.dumps(
            self.valid_plan
        )

        self.agent = PlannerAgent(llm=self.mock_llm)

        self.state = AgentState.create(
            user_request="Fix the authentication bug",
            repository_id="test_repository"
        )

    def test_valid_plan_generation(self):

        result = self.agent.run(self.state)

        self.assertEqual(result["total_steps"], 2)
        self.assertEqual(result["complexity"], "medium")

        self.assertEqual(
            result["plan"]["task_type"],
            "bug_fix"
        )

    def test_plan_saved_in_shared_state(self):

        self.agent.run(self.state)

        saved_plan = self.state.context["execution_plan"]

        self.assertEqual(
            saved_plan["task_summary"],
            "Fix authentication bug"
        )

    def test_invalid_json_rejected(self):

        self.mock_llm.generate_response.return_value = "Invalid JSON"

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_missing_field_rejected(self):

        invalid_plan = self.valid_plan.copy()
        del invalid_plan["task_summary"]

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_plan
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_empty_steps_rejected(self):

        invalid_plan = self.valid_plan.copy()
        invalid_plan["steps"] = []

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_plan
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_unknown_agent_rejected(self):

        invalid_plan = self.valid_plan.copy()

        invalid_plan["required_agents"] = [
            "UnknownAgent"
        ]

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_plan
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_invalid_required_agents_type(self):

        invalid_plan = self.valid_plan.copy()
        invalid_plan["required_agents"] = "ResearchAgent"

        self.mock_llm.generate_response.return_value = json.dumps(
            invalid_plan
        )

        with self.assertRaises(ValueError):
            self.agent.run(self.state)


if __name__ == "__main__":
    unittest.main()
