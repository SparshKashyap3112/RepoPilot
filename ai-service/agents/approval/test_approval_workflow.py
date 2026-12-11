import unittest
from unittest.mock import Mock

from agents.approval.approval_workflow import ApprovalWorkflow


class TestApprovalWorkflow(unittest.TestCase):

    def setUp(self):

        self.manager = Mock()
        self.executor = Mock()

        self.manager.get_approval.return_value = {
            "approval_id": "approval-123",
            "status": "pending"
        }

        self.manager.approve.return_value = {
            "approval_id": "approval-123",
            "status": "approved"
        }

        self.manager.reject.return_value = {
            "approval_id": "approval-123",
            "status": "rejected"
        }

        self.executor.execute_approved.return_value = {
            "success": True,
            "status": "completed",
            "applied": True,
            "results": []
        }

        self.workflow = ApprovalWorkflow(
            repository_path="test_repository",
            approval_manager=self.manager,
            safe_patch_executor=self.executor
        )

    def test_approve_request(self):

        result = self.workflow.approve_request(
            "approval-123"
        )

        self.assertTrue(result["success"])
        self.assertEqual(result["status"], "approved")

        self.manager.approve.assert_called_once_with(
            "approval-123"
        )

    def test_reject_request(self):

        result = self.workflow.reject_request(
            "approval-123",
            "Changes are not required."
        )

        self.assertTrue(result["success"])
        self.assertEqual(result["status"], "rejected")

        self.manager.reject.assert_called_once_with(
            "approval-123",
            "Changes are not required."
        )

    def test_approved_request_can_be_executed(self):

        self.executor.execute_approved.return_value = {
            "success": True,
            "status": "completed",
            "applied": True,
            "results": []
        }

        result = self.workflow.execute_approved(
            "approval-123"
        )

        self.assertTrue(result["success"])
        self.assertEqual(result["status"], "completed")

        self.executor.execute_approved.assert_called_once_with(
            "approval-123"
        )

    def test_approval_does_not_execute_patch(self):

        self.workflow.approve_request(
            "approval-123"
        )

        self.executor.execute_approved.assert_not_called()

    def test_rejection_does_not_execute_patch(self):

        self.workflow.reject_request(
            "approval-123"
        )

        self.executor.execute_approved.assert_not_called()

    def test_already_approved_request_cannot_be_approved_again(self):

        self.manager.get_approval.return_value = {
            "approval_id": "approval-123",
            "status": "approved"
        }

        with self.assertRaises(ValueError):

            self.workflow.approve_request(
                "approval-123"
            )

        self.manager.approve.assert_not_called()

    def test_rejected_request_cannot_be_approved(self):

        self.manager.get_approval.return_value = {
            "approval_id": "approval-123",
            "status": "rejected"
        }

        with self.assertRaises(ValueError):

            self.workflow.approve_request(
                "approval-123"
            )

        self.manager.approve.assert_not_called()

    def test_approved_request_cannot_be_rejected_again(self):

        self.manager.get_approval.return_value = {
            "approval_id": "approval-123",
            "status": "approved"
        }

        with self.assertRaises(ValueError):

            self.workflow.reject_request(
                "approval-123"
            )

        self.manager.reject.assert_not_called()

    def test_execution_failure_is_returned(self):

        self.executor.execute_approved.return_value = {
            "success": False,
            "status": "validation_failed",
            "applied": False,
            "message": "Patch validation failed."
        }

        result = self.workflow.execute_approved(
            "approval-123"
        )

        self.assertFalse(result["success"])
        self.assertEqual(
            result["status"],
            "validation_failed"
        )


if __name__ == "__main__":
    unittest.main()
