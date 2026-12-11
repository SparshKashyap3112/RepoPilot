import unittest

from agents import (
    AgentState,
    BaseAgent,
    TaskManager,
    AgentRegistry
)


class DummyAgent(BaseAgent):

    def run(self, state: AgentState) -> dict:

        return {
            "message": "Dummy agent executed successfully.",
            "repository_id": state.repository_id
        }


class FailingAgent(BaseAgent):

    def run(self, state: AgentState) -> dict:

        raise RuntimeError("Simulated agent failure.")


class TestAgentArchitecture(unittest.TestCase):

    def setUp(self):

        self.task_manager = TaskManager()

        self.state = self.task_manager.create_task(
            user_request="Fix a bug in the authentication module.",
            repository_id="test_repository"
        )

        self.registry = AgentRegistry()

    def test_task_creation(self):

        self.assertIsNotNone(self.state.task_id)

        self.assertEqual(
            self.state.status,
            "pending"
        )

        self.assertEqual(
            self.state.repository_id,
            "test_repository"
        )

    def test_shared_context(self):

        self.state.update_context(
            "research",
            {"files": ["auth.py"]}
        )

        self.assertIn(
            "research",
            self.state.context
        )

    def test_agent_execution(self):

        agent = DummyAgent("DummyAgent")

        result = agent.execute(self.state)

        self.assertTrue(result["success"])

        self.assertIn(
            "DummyAgent",
            self.state.completed_agents
        )

        self.assertIn(
            "DummyAgent",
            self.state.context
        )

    def test_agent_failure(self):

        agent = FailingAgent("FailingAgent")

        result = agent.execute(self.state)

        self.assertFalse(result["success"])

        self.assertTrue(
            len(self.state.errors) > 0
        )

    def test_agent_registration(self):

        agent = DummyAgent("ResearchAgent")

        self.registry.register(agent)

        self.assertEqual(
            self.registry.get("ResearchAgent"),
            agent
        )

    def test_duplicate_registration(self):

        self.registry.register(
            DummyAgent("ResearchAgent")
        )

        with self.assertRaises(ValueError):

            self.registry.register(
                DummyAgent("ResearchAgent")
            )

    def test_task_status_update(self):

        updated = self.task_manager.update_status(
            self.state.task_id,
            "running"
        )

        self.assertEqual(
            updated.status,
            "running"
        )

    def test_invalid_task_status(self):

        with self.assertRaises(ValueError):

            self.task_manager.update_status(
                self.state.task_id,
                "unknown"
            )

    def test_task_retrieval(self):

        retrieved = self.task_manager.get_task(
            self.state.task_id
        )

        self.assertEqual(
            retrieved.task_id,
            self.state.task_id
        )


if __name__ == "__main__":

    unittest.main(verbosity=2)
