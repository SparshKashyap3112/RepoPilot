import copy
import unittest

from agents.approval.approval_manager import ApprovalManager


class TestApprovalManager(unittest.TestCase):

    def setUp(self):

        self.manager = ApprovalManager()

        self.proposal = {
            "summary": "Add login validation",
            "applied": False,
            "changes": [
                {
                    "file_path": "src/auth.py",
                    "change_type": "modify",
                    "explanation": "Add input validation",
                    "original_code": "def login():\n    pass",
                    "proposed_code": (
                        "def login(username, password):\n"
                        "    if not username or not password:\n"
                        "        raise ValueError('Invalid input')\n"
                    )
                }
            ]
        }

        self.review = {
            "review_summary": "Changes look acceptable.",
            "overall_risk": "low",
            "recommendation": "ready_for_human_approval",
            "findings": []
        }

    def create_request(self):

        return self.manager.create_approval_request(
            "task-123",
            self.proposal,
            self.review
        )

    def test_create_approval_request(self):

        result = self.create_request()

        self.assertEqual(result["status"], "pending")
        self.assertEqual(result["task_id"], "task-123")
        self.assertTrue(result["approval_id"])

    def test_approve_request(self):

        request = self.create_request()

        result = self.manager.approve(
            request["approval_id"],
            self.proposal
        )

        self.assertEqual(result["status"], "approved")

    def test_reject_request(self):

        request = self.create_request()

        result = self.manager.reject(
            request["approval_id"],
            "Not required"
        )

        self.assertEqual(result["status"], "rejected")
        self.assertEqual(result["decision"], "Not required")

    def test_approved_proposal_can_be_retrieved(self):

        request = self.create_request()

        self.manager.approve(request["approval_id"])

        approved = self.manager.get_approved_proposal(
            request["approval_id"]
        )

        self.assertEqual(
            approved["summary"],
            self.proposal["summary"]
        )

    def test_pending_proposal_cannot_be_retrieved_as_approved(self):

        request = self.create_request()

        with self.assertRaises(ValueError):

            self.manager.get_approved_proposal(
                request["approval_id"]
            )

    def test_approval_cannot_be_repeated(self):

        request = self.create_request()

        self.manager.approve(request["approval_id"])

        with self.assertRaises(ValueError):

            self.manager.approve(request["approval_id"])

    def test_rejected_request_cannot_be_approved(self):

        request = self.create_request()

        self.manager.reject(request["approval_id"])

        with self.assertRaises(ValueError):

            self.manager.approve(request["approval_id"])

    def test_high_risk_review_is_blocked(self):

        dangerous_review = copy.deepcopy(self.review)
        dangerous_review["overall_risk"] = "high"

        with self.assertRaises(ValueError):

            self.manager.create_approval_request(
                "task-123",
                self.proposal,
                dangerous_review
            )

    def test_changes_required_review_is_blocked(self):

        review = copy.deepcopy(self.review)
        review["recommendation"] = "changes_required"

        with self.assertRaises(ValueError):

            self.manager.create_approval_request(
                "task-123",
                self.proposal,
                review
            )

    def test_path_traversal_is_blocked(self):

        proposal = copy.deepcopy(self.proposal)

        proposal["changes"][0]["file_path"] = "../outside.py"

        with self.assertRaises(ValueError):

            self.manager.create_approval_request(
                "task-123",
                proposal,
                self.review
            )

    def test_environment_file_is_blocked(self):

        proposal = copy.deepcopy(self.proposal)

        proposal["changes"][0]["file_path"] = ".env"

        with self.assertRaises(ValueError):

            self.manager.create_approval_request(
                "task-123",
                proposal,
                self.review
            )

    def test_deletion_is_blocked_by_default(self):

        proposal = copy.deepcopy(self.proposal)

        proposal["changes"][0]["change_type"] = "delete"
        proposal["changes"][0]["proposed_code"] = ""

        with self.assertRaises(ValueError):

            self.manager.create_approval_request(
                "task-123",
                proposal,
                self.review
            )

    def test_changed_proposal_cannot_be_approved(self):

        request = self.create_request()

        modified_proposal = copy.deepcopy(self.proposal)

        modified_proposal["changes"][0]["proposed_code"] = (
            "print('modified after approval request')"
        )

        with self.assertRaises(ValueError):

            self.manager.approve(
                request["approval_id"],
                modified_proposal
            )

    def test_unknown_approval_id_is_rejected(self):

        with self.assertRaises(KeyError):

            self.manager.get_approval("unknown-id")


if __name__ == "__main__":
    unittest.main()
