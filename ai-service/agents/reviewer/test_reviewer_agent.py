import unittest
from unittest.mock import Mock

from agents.agent_state import AgentState
from agents.reviewer.reviewer_agent import ReviewerAgent


class TestReviewerAgent(unittest.TestCase):

    def setUp(self):

        self.mock_engine = Mock()

        self.mock_engine.review_diff.return_value = {
            "review_summary": "One security issue found.",
            "overall_risk": "high",
            "findings": [
                {
                    "title": "Potential SQL injection",
                    "category": "security",
                    "severity": "high",
                    "file_path": "auth/login.py",
                    "line_number": 2,
                    "description": "Unsafe SQL query construction.",
                    "impact": "An attacker may manipulate the query.",
                    "recommendation": "Use parameterized queries.",
                    "confidence": 0.95
                }
            ],
            "files_reviewed": 1,
            "total_added_lines": 2,
            "total_deleted_lines": 1
        }

        self.agent = ReviewerAgent(
            review_engine=self.mock_engine
        )

        self.state = AgentState.create(
            user_request="Fix authentication validation",
            repository_id="test_repository"
        )

        self.state.update_context(
            "code_proposal",
            {
                "summary": "Fix authentication validation",
                "total_changes": 1,
                "status": "proposed",
                "applied": False,
                "changes": [
                    {
                        "file_path": "auth/login.py",
                        "change_type": "modify",
                        "explanation": "Add password validation",
                        "original_code": (
                            "def login(password):\n"
                            "    return authenticate(password)"
                        ),
                        "proposed_code": (
                            "def login(password):\n"
                            "    if not password:\n"
                            "        raise ValueError('Empty password')\n"
                            "    return authenticate(password)"
                        )
                    }
                ]
            }
        )

        self.state.update_context(
            "research_results",
            {
                "results": [
                    {
                        "content": "def login(password):",
                        "metadata": {
                            "relative_path": "auth/login.py"
                        }
                    }
                ]
            }
        )

    def test_reviewer_execution(self):

        result = self.agent.run(self.state)

        self.assertEqual(
            result["status"],
            "review_completed"
        )

        self.assertEqual(
            result["total_findings"],
            1
        )

    def test_existing_review_engine_called(self):

        self.agent.run(self.state)

        self.mock_engine.review_diff.assert_called_once()

    def test_unified_diff_generated(self):

        self.agent.run(self.state)

        call_args = self.mock_engine.review_diff.call_args

        diff_text = call_args.kwargs["diff_text"]

        self.assertIn(
            "diff --git a/auth/login.py b/auth/login.py",
            diff_text
        )

        self.assertIn(
            "+    if not password:",
            diff_text
        )

    def test_review_saved_in_shared_state(self):

        self.agent.run(self.state)

        self.assertIn(
            "code_review",
            self.state.context
        )

    def test_high_risk_requires_changes(self):

        result = self.agent.run(self.state)

        self.assertEqual(
            result["recommendation"],
            "changes_required"
        )

    def test_no_findings_ready_for_approval(self):

        self.mock_engine.review_diff.return_value = {
            "review_summary": "No significant issues found.",
            "overall_risk": "none",
            "findings": [],
            "files_reviewed": 1
        }

        result = self.agent.run(self.state)

        self.assertEqual(
            result["recommendation"],
            "ready_for_human_approval"
        )

    def test_medium_risk_requires_human_review(self):

        self.mock_engine.review_diff.return_value = {
            "review_summary": "Minor reliability concern.",
            "overall_risk": "medium",
            "findings": [],
            "files_reviewed": 1
        }

        result = self.agent.run(self.state)

        self.assertEqual(
            result["recommendation"],
            "human_review_required"
        )

    def test_path_traversal_rejected(self):

        self.state.context["code_proposal"]["changes"][0][
            "file_path"
        ] = "../../outside.py"

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

        self.mock_engine.review_diff.assert_not_called()

    def test_missing_proposal_rejected(self):

        self.state.context.pop("code_proposal")

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_already_applied_proposal_rejected(self):

        self.state.context["code_proposal"]["applied"] = True

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_empty_changes_rejected(self):

        self.state.context["code_proposal"]["changes"] = []

        with self.assertRaises(ValueError):
            self.agent.run(self.state)

    def test_patch_is_never_applied(self):

        result = self.agent.run(self.state)

        self.assertFalse(result["patch_applied"])

        self.assertFalse(
            self.state.context["code_proposal"]["applied"]
        )


if __name__ == "__main__":
    unittest.main()
