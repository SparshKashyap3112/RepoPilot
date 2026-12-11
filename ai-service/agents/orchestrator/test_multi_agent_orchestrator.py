import unittest

from agents.orchestrator.multi_agent_orchestrator import (
    MultiAgentOrchestrator
)


class FakeAgent:

    def __init__(
        self,
        name,
        callback=None,
        should_fail=False
    ):

        self.name = name
        self.callback = callback
        self.should_fail = should_fail
        self.calls = 0

    def execute(self, state):

        self.calls += 1

        # Use the actual AgentState method signature.
        state.add_log(
            self.name,
            f"{self.name} executed"
        )

        if self.should_fail:

            state.add_error(
                self.name,
                f"{self.name} test failure"
            )

            return {
                "success": False,
                "error": f"{self.name} test failure"
            }

        result = {}

        if self.callback:
            result = self.callback(state)

        state.mark_completed(self.name)

        state.update_context(
            self.name,
            result
        )

        return {
            "success": True,
            "result": result
        }


class TestMultiAgentOrchestrator(unittest.TestCase):

    def setUp(self):

        def planner_callback(state):

            plan = {
                "task_summary": "Test coding task",

                "required_agents": [
                    "ReviewerAgent",
                    "CodingAgent",
                    "ResearchAgent"
                ],

                "steps": [
                    "Research the repository",
                    "Generate a code proposal",
                    "Review the proposal"
                ]
            }

            state.update_context(
                "execution_plan",
                plan
            )

            return plan

        def research_callback(state):

            state.update_context(
                "research_results",
                {"results": []}
            )

            return {"results": []}

        def coding_callback(state):

            proposal = {
                "summary": "Test proposal",
                "status": "proposed",
                "applied": False,

                "changes": [
                    {
                        "file_path": "app.py",
                        "change_type": "modify",
                        "explanation": "Test change",
                        "original_code": "x = 1",
                        "proposed_code": "x = 2"
                    }
                ]
            }

            state.update_context(
                "code_proposal",
                proposal
            )

            return proposal

        def reviewer_callback(state):

            review = {
                "review": {
                    "review_summary": "No issues found.",
                    "overall_risk": "none",
                    "findings": []
                },

                "recommendation": "ready_for_human_approval",
                "status": "review_completed",
                "patch_applied": False
            }

            state.update_context(
                "code_review",
                review
            )

            return review

        self.planner = FakeAgent(
            "PlannerAgent",
            planner_callback
        )

        self.research = FakeAgent(
            "ResearchAgent",
            research_callback
        )

        self.coding = FakeAgent(
            "CodingAgent",
            coding_callback
        )

        self.reviewer = FakeAgent(
            "ReviewerAgent",
            reviewer_callback
        )

        self.orchestrator = MultiAgentOrchestrator(
            planner=self.planner,
            research=self.research,
            coding=self.coding,
            reviewer=self.reviewer
        )

    def test_complete_workflow(self):

        result = self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertTrue(result["success"])

        self.assertEqual(
            result["status"],
            "waiting_for_approval"
        )

    def test_all_agents_execute(self):

        self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertEqual(self.planner.calls, 1)
        self.assertEqual(self.research.calls, 1)
        self.assertEqual(self.coding.calls, 1)
        self.assertEqual(self.reviewer.calls, 1)

    def test_dependency_execution_order(self):

        result = self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        completed = result["completed_agents"]

        self.assertLess(
            completed.index("ResearchAgent"),
            completed.index("CodingAgent")
        )

        self.assertLess(
            completed.index("CodingAgent"),
            completed.index("ReviewerAgent")
        )

    def test_plan_saved_in_result(self):

        result = self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertIsNotNone(
            result["execution_plan"]
        )

    def test_code_proposal_returned(self):

        result = self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertIsNotNone(
            result["code_proposal"]
        )

    def test_review_returned(self):

        result = self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertIsNotNone(
            result["code_review"]
        )

    def test_agent_failure_stops_workflow(self):

        failing_research = FakeAgent(
            "ResearchAgent",
            should_fail=True
        )

        orchestrator = MultiAgentOrchestrator(
            planner=self.planner,
            research=failing_research,
            coding=self.coding,
            reviewer=self.reviewer
        )

        result = orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertFalse(result["success"])

        self.assertEqual(
            result["status"],
            "failed"
        )

        self.assertEqual(self.coding.calls, 0)
        self.assertEqual(self.reviewer.calls, 0)

    def test_unsupported_agent_rejected(self):

        def unsupported_plan(state):

            plan = {
                "required_agents": ["TestingAgent"]
            }

            state.update_context(
                "execution_plan",
                plan
            )

            return plan

        planner = FakeAgent(
            "PlannerAgent",
            unsupported_plan
        )

        orchestrator = MultiAgentOrchestrator(
            planner=planner,
            research=self.research,
            coding=self.coding,
            reviewer=self.reviewer
        )

        result = orchestrator.run(
            "Run tests",
            "test_repo"
        )

        self.assertFalse(result["success"])

        self.assertEqual(
            result["status"],
            "failed"
        )

    def test_workflow_never_applies_patch(self):

        result = self.orchestrator.run(
            "Add login validation",
            "test_repo"
        )

        self.assertFalse(
            result["code_proposal"]["applied"]
        )

        self.assertFalse(
            result["code_review"]["patch_applied"]
        )


if __name__ == "__main__":
    unittest.main()
