import difflib
import unittest
from pathlib import Path
from fastapi.testclient import TestClient

import sys
sys.path.insert(0, str(Path(__file__).parent))

from api import app

class TestPhase4ApiE2E(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.repo_id = "repo_phase4_test"
        self.source_file = Path(__file__).parent.parent / "backend" / "storage" / "repositories" / self.repo_id / "source" / "app.py"
        self.original_code = """def get_user(user_id):
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return database.execute(query)
"""
        self.source_file.write_text(self.original_code, encoding="utf-8")

    def tearDown(self):
        # Restore original code after test
        if self.source_file.exists():
            self.source_file.write_text(self.original_code, encoding="utf-8")
        backup_dir = self.source_file.parent.parent / ".repopilot" / "backups"
        if backup_dir.exists():
            import shutil
            shutil.rmtree(backup_dir, ignore_errors=True)

    def test_score_endpoint(self):
        sample_review = {
            "review_summary": "Issues found",
            "findings": [
                {
                    "title": "SQL Injection",
                    "category": "security",
                    "severity": "high",
                    "file_path": "app.py",
                    "line_number": 2,
                    "confidence": 0.95,
                    "description": "Raw string concatenation in query",
                    "recommendation": "Use parameterized query"
                }
            ]
        }
        res = self.client.post("/review/score", json={"review": sample_review})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "success")
        scored = data["result"]
        self.assertEqual(scored["overall_risk"], "high")
        self.assertEqual(scored["findings"][0]["priority"], "P1 - High")
        self.assertEqual(scored["findings"][0]["priority_score"], 71.25)

    def test_validate_patch_valid_and_invalid(self):
        fixed_code = """def get_user(user_id):
    query = "SELECT * FROM users WHERE id = %s"
    return database.execute(query, (user_id,))
"""
        diff = "".join(difflib.unified_diff(
            self.original_code.splitlines(keepends=True),
            fixed_code.splitlines(keepends=True),
            fromfile="a/app.py",
            tofile="b/app.py"
        ))

        valid_patch = {
            "file_path": "app.py",
            "original_code": self.original_code,
            "fixed_code": fixed_code,
            "unified_diff": diff
        }

        # 1. Valid patch
        res = self.client.post("/review/validate", json={"repositoryId": self.repo_id, "patch": valid_patch})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["validation"]["valid"])
        self.assertTrue(data["validation"]["original_hash"])
        self.assertTrue(data["validation"]["fixed_hash"])

        # 2. Path traversal rejection
        invalid_path_patch = dict(valid_patch)
        invalid_path_patch["file_path"] = "../secret.py"
        res_traversal = self.client.post("/review/validate", json={"repositoryId": self.repo_id, "patch": invalid_path_patch})
        self.assertEqual(res_traversal.status_code, 200)
        self.assertFalse(res_traversal.json()["validation"]["valid"])
        self.assertIn("Invalid file path or path traversal detected.", res_traversal.json()["validation"]["errors"])

        # 3. Modified unified diff rejection
        tampered_diff_patch = dict(valid_patch)
        tampered_diff_patch["unified_diff"] = "tampered diff"
        res_tampered = self.client.post("/review/validate", json={"repositoryId": self.repo_id, "patch": tampered_diff_patch})
        self.assertEqual(res_tampered.status_code, 200)
        self.assertFalse(res_tampered.json()["validation"]["valid"])

    def test_apply_and_rollback_workflow(self):
        fixed_code = """def get_user(user_id):
    query = "SELECT * FROM users WHERE id = %s"
    return database.execute(query, (user_id,))
"""
        diff = "".join(difflib.unified_diff(
            self.original_code.splitlines(keepends=True),
            fixed_code.splitlines(keepends=True),
            fromfile="a/app.py",
            tofile="b/app.py"
        ))

        patch = {
            "file_path": "app.py",
            "original_code": self.original_code,
            "fixed_code": fixed_code,
            "unified_diff": diff
        }

        # Validate
        val_res = self.client.post("/review/validate", json={"repositoryId": self.repo_id, "patch": patch})
        validation = val_res.json()["validation"]
        self.assertTrue(validation["valid"])

        # Reject without approval
        res_no_approval = self.client.post("/review/apply", json={
            "repositoryId": self.repo_id,
            "patch": patch,
            "validationResult": validation,
            "approved": False
        })
        self.assertEqual(res_no_approval.status_code, 403)
        self.assertEqual(self.source_file.read_text(encoding="utf-8"), self.original_code)

        # Apply with approval
        res_apply = self.client.post("/review/apply", json={
            "repositoryId": self.repo_id,
            "patch": patch,
            "validationResult": validation,
            "approved": True
        })
        self.assertEqual(res_apply.status_code, 200)
        apply_data = res_apply.json()
        self.assertTrue(apply_data["result"]["success"])
        backup_path = apply_data["result"]["backup_path"]
        fixed_hash = apply_data["result"]["fixed_hash"]
        self.assertTrue(Path(backup_path).exists())

        # Verify source file updated
        self.assertEqual(self.source_file.read_text(encoding="utf-8"), fixed_code)

        # Rollback
        res_rollback = self.client.post("/review/rollback", json={
            "repositoryId": self.repo_id,
            "filePath": "app.py",
            "backupPath": backup_path,
            "expectedCurrentHash": fixed_hash
        })
        self.assertEqual(res_rollback.status_code, 200)
        rollback_data = res_rollback.json()
        self.assertTrue(rollback_data["result"]["success"])

        # Verify source file restored
        self.assertEqual(self.source_file.read_text(encoding="utf-8"), self.original_code)


if __name__ == "__main__":
    unittest.main()

