import unittest
from unittest.mock import Mock

from agents.agent_state import AgentState
from agents.research.research_agent import ResearchAgent


class TestResearchAgent(unittest.TestCase):

    def setUp(self):

        self.mock_search = Mock()

        self.mock_search.search.return_value = [
            {
                "score": 0.95,
                "content": "def authenticate_user(username, password):",
                "metadata": {
                    "relative_path": "auth/login.py",
                    "start_line": 10,
                    "end_line": 20,
                    "language": "python"
                },
                "sources": ["auth/login.py"]
            }
        ]

        self.agent = ResearchAgent(
            hybrid_search=self.mock_search
        )

        self.state = AgentState.create(
            user_request="Find authentication logic",
            repository_id="test_repository"
        )

        self.state.update_context(
            "execution_plan",
            {
                "task_summary": "Investigate authentication",
                "steps": [
                    {
                        "step": 1,
                        "description": "Find login implementation",
                        "agent": "ResearchAgent",
                        "expected_result": "Login code identified"
                    },
                    {
                        "step": 2,
                        "description": "Implement fix",
                        "agent": "CodingAgent",
                        "expected_result": "Bug fixed"
                    }
                ]
            }
        )

    def test_research_execution(self):

        result = self.agent.run(self.state)

        self.assertEqual(result["repository_id"], "test_repository")

        self.assertGreater(result["total_sources"], 0)

    def test_hybrid_search_called(self):

        self.agent.run(self.state)

        self.assertTrue(
            self.mock_search.search.called
        )

    def test_research_results_saved_in_state(self):

        self.agent.run(self.state)

        self.assertIn(
            "research_results",
            self.state.context
        )

    def test_research_queries_generated(self):

        result = self.agent.run(self.state)

        self.assertGreater(
            len(result["queries"]),
            0
        )

        self.assertLessEqual(
            len(result["queries"]),
            3
        )

    def test_duplicate_results_removed(self):

        self.mock_search.search.return_value = [
            {
                "score": 0.95,
                "content": "def authenticate_user():",
                "metadata": {
                    "relative_path": "auth/login.py",
                    "start_line": 10,
                    "end_line": 20
                },
                "sources": ["auth/login.py"]
            },
            {
                "score": 0.90,
                "content": "def authenticate_user():",
                "metadata": {
                    "relative_path": "auth/login.py",
                    "start_line": 10,
                    "end_line": 20
                },
                "sources": ["auth/login.py"]
            }
        ]

        result = self.agent.run(self.state)

        self.assertEqual(
            result["total_sources"],
            1
        )

    def test_empty_search_results(self):

        self.mock_search.search.return_value = []

        result = self.agent.run(self.state)

        self.assertEqual(
            result["total_sources"],
            0
        )

    def test_search_error_propagated(self):

        self.mock_search.search.side_effect = RuntimeError(
            "ChromaDB unavailable"
        )

        with self.assertRaises(RuntimeError):
            self.agent.run(self.state)


if __name__ == "__main__":
    unittest.main()
