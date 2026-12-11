import difflib
import tempfile
import unittest

from pathlib import Path

from code_review.patch_validator import PatchValidator
from code_review.patch_applier import PatchApplier


class TestPatchWorkflow(unittest.TestCase):

    def setUp(self):

        self.temp_dir = tempfile.TemporaryDirectory()
        self.repository = Path(self.temp_dir.name)

        self.source_file = self.repository / "app.py"

        self.original_code = '''\
def get_user(user_id):
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return database.execute(query)
'''

        self.fixed_code = '''\
def get_user(user_id):
    query = "SELECT * FROM users WHERE id = %s"
    return database.execute(query, (user_id,))
'''

        self.source_file.write_text(
            self.original_code,
            encoding="utf-8"
        )

        self.validator = PatchValidator()
        self.applier = PatchApplier()

        self.patch = self.create_patch()

    def tearDown(self):
        self.temp_dir.cleanup()

    def create_patch(self):

        unified_diff = "".join(
            difflib.unified_diff(
                self.original_code.splitlines(keepends=True),
                self.fixed_code.splitlines(keepends=True),
                fromfile="a/app.py",
                tofile="b/app.py"
            )
        )

        return {
            "file_path": "app.py",
            "original_code": self.original_code,
            "fixed_code": self.fixed_code,
            "unified_diff": unified_diff
        }

    def test_valid_patch_application_and_rollback(self):

        validation = self.validator.validate_patch(
            str(self.repository),
            self.patch
        )

        self.assertTrue(validation["valid"])

        result = self.applier.apply_patch(
            str(self.repository),
            self.patch,
            validation,
            approved=True
        )

        self.assertTrue(result["success"])
        self.assertTrue(result["applied"])

        updated_code = self.source_file.read_text(
            encoding="utf-8"
        )

        self.assertEqual(updated_code, self.fixed_code)

        rollback = self.applier.rollback(
            repository_path=str(self.repository),
            target_path=result["file_path"],
            backup_path=result["backup_path"],
            expected_current_hash=result["fixed_hash"]
        )

        self.assertTrue(rollback["success"])

        restored_code = self.source_file.read_text(
            encoding="utf-8"
        )

        self.assertEqual(restored_code, self.original_code)

    def test_reject_patch_without_approval(self):

        validation = self.validator.validate_patch(
            str(self.repository),
            self.patch
        )

        result = self.applier.apply_patch(
            str(self.repository),
            self.patch,
            validation,
            approved=False
        )

        self.assertFalse(result["success"])

        self.assertEqual(
            self.source_file.read_text(encoding="utf-8"),
            self.original_code
        )

    def test_reject_path_traversal(self):

        malicious_patch = self.patch.copy()
        malicious_patch["file_path"] = "../outside.py"

        validation = self.validator.validate_patch(
            str(self.repository),
            malicious_patch
        )

        self.assertFalse(validation["valid"])

        self.assertIn(
            "Invalid file path or path traversal detected.",
            validation["errors"]
        )

    def test_reject_source_changed_after_validation(self):

        validation = self.validator.validate_patch(
            str(self.repository),
            self.patch
        )

        self.assertTrue(validation["valid"])

        # Simulate another process changing the source file
        self.source_file.write_text(
            "# This file was modified after validation\n",
            encoding="utf-8"
        )

        result = self.applier.apply_patch(
            str(self.repository),
            self.patch,
            validation,
            approved=True
        )

        self.assertFalse(result["success"])

        self.assertIn(
            "Source file changed after validation.",
            result["message"]
        )

    def test_reject_modified_unified_diff(self):

        invalid_patch = self.patch.copy()
        invalid_patch["unified_diff"] = "malicious diff"

        validation = self.validator.validate_patch(
            str(self.repository),
            invalid_patch
        )

        self.assertFalse(validation["valid"])

        self.assertIn(
            "Unified diff does not match the proposed code.",
            validation["errors"]
        )


if __name__ == "__main__":

    print("\n========== REPOPILOT PATCH WORKFLOW TESTS ==========\n")

    unittest.main(verbosity=2)
