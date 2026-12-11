import copy
import unittest
from unittest.mock import Mock, call

from agents.approval.safe_patch_executor import SafePatchExecutor


class TestSafePatchExecutor(unittest.TestCase):

    def setUp(self):

        self.approval_manager = Mock()

        self.validator = Mock()
        self.applier = Mock()

        self.proposal = {
            "summary": "Update authentication",
            "applied": False,
            "changes": [
                {
                    "file_path": "src/auth.py",
                    "change_type": "modify",
                    "original_code": "def login():\n    pass\n",
                    "proposed_code": (
                        "def login(username, password):\n"
                        "    if not username or not password:\n"
                        "        raise ValueError('Invalid input')\n"
                    )
                }
            ]
        }

        self.approval_manager.get_approval.return_value = {
            "approval_id": "approval-123",
            "status": "approved"
        }

        self.approval_manager.get_approved_proposal.return_value = (
            copy.deepcopy(self.proposal)
        )

        self.validator.validate_patch.return_value = {
            "valid": True,
            "errors": [],
            "file_path": "src/auth.py",
            "original_hash": "original-hash",
            "fixed_hash": "fixed-hash",
            "requires_approval": True,
            "applied": False
        }

        self.applier.apply_patch.return_value = {
            "success": True,
            "message": "Patch applied.",
            "file_path": "src/auth.py",
            "backup_path": ".repopilot/backups/auth.py",
            "fixed_hash": "fixed-hash",
            "applied": True
        }

        self.executor = SafePatchExecutor(
            repository_path="test_repository",
            approval_manager=self.approval_manager,
            patch_validator=self.validator,
            patch_applier=self.applier
        )

    def test_approved_patch_is_applied(self):

        result = self.executor.execute_approved(
            "approval-123"
        )

        self.assertTrue(result["success"])
        self.assertTrue(result["applied"])
        self.assertEqual(result["status"], "completed")

        self.applier.apply_patch.assert_called_once()

    def test_unapproved_request_is_blocked(self):

        self.approval_manager.get_approval.return_value = {
            "approval_id": "approval-123",
            "status": "pending"
        }

        result = self.executor.execute_approved(
            "approval-123"
        )

        self.assertFalse(result["success"])
        self.assertEqual(
            result["status"],
            "approval_required"
        )

        self.validator.validate_patch.assert_not_called()
        self.applier.apply_patch.assert_not_called()

    def test_invalid_patch_is_not_applied(self):

        self.validator.validate_patch.return_value = {
            "valid": False,
            "errors": ["Source file has changed."]
        }

        result = self.executor.execute_approved(
            "approval-123"
        )

        self.assertFalse(result["success"])
        self.assertEqual(
            result["status"],
            "validation_failed"
        )

        self.applier.apply_patch.assert_not_called()

    def test_all_patches_are_validated_before_application(self):

        second_change = copy.deepcopy(
            self.proposal["changes"][0]
        )

        second_change["file_path"] = "src/user.py"

        proposal = copy.deepcopy(self.proposal)
        proposal["changes"].append(second_change)

        self.approval_manager.get_approved_proposal.return_value = (
            proposal
        )

        self.applier.apply_patch.side_effect = [
            {
                "success": True,
                "message": "First patch applied.",
                "file_path": "src/auth.py",
                "backup_path": "backup/auth.py",
                "fixed_hash": "hash-1",
                "applied": True
            },
            {
                "success": True,
                "message": "Second patch applied.",
                "file_path": "src/user.py",
                "backup_path": "backup/user.py",
                "fixed_hash": "hash-2",
                "applied": True
            }
        ]

        result = self.executor.execute_approved(
            "approval-123"
        )

        self.assertTrue(result["success"])

        self.assertEqual(
            self.validator.validate_patch.call_count,
            2
        )

        self.assertEqual(
            self.applier.apply_patch.call_count,
            2
        )

    def test_failed_application_triggers_rollback(self):

        proposal = copy.deepcopy(self.proposal)

        second_change = copy.deepcopy(
            self.proposal["changes"][0]
        )

        second_change["file_path"] = "src/user.py"

        proposal["changes"].append(second_change)

        self.approval_manager.get_approved_proposal.return_value = (
            proposal
        )

        self.applier.apply_patch.side_effect = [
            {
                "success": True,
                "message": "First patch applied.",
                "file_path": "src/auth.py",
                "backup_path": "backup/auth.py",
                "fixed_hash": "hash-1",
                "applied": True
            },
            {
                "success": False,
                "message": "Second patch failed.",
                "applied": False
            }
        ]

        self.applier.rollback.return_value = {
            "success": True,
            "message": "Rollback completed successfully.",
            "restored_file": "src/auth.py"
        }

        result = self.executor.execute_approved(
            "approval-123"
        )

        self.assertFalse(result["success"])
        self.assertEqual(
            result["status"],
            "application_failed"
        )

        self.applier.rollback.assert_called_once()

        self.assertTrue(result["rollback_success"])

    def test_unsupported_create_operation_is_rejected(self):

        proposal = copy.deepcopy(self.proposal)

        proposal["changes"][0]["change_type"] = "create"

        self.approval_manager.get_approved_proposal.return_value = (
            proposal
        )

        result = self.executor.execute_approved(
            "approval-123"
        )

        self.assertFalse(result["success"])
        self.assertEqual(
            result["status"],
            "validation_failed"
        )

        self.applier.apply_patch.assert_not_called()


if __name__ == "__main__":
    unittest.main()
