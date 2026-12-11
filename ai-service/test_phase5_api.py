import unittest
from pathlib import Path
from fastapi.testclient import TestClient
import sys
sys.path.insert(0, str(Path(__file__).parent))

from api import app, get_agent_services

class TestPhase5Api(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.repo_id = "repo_phase4_test"
        self.source_file = Path(__file__).parent.parent / "backend" / "storage" / "repositories" / self.repo_id / "source" / "app.py"
        self.original_code = """def get_user(user_id):
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return database.execute(query)
"""
        self.source_file.write_text(self.original_code, encoding="utf-8")

    def test_agent_api_routes(self):
        # 1. Invalid repository ID check
        res = self.client.post("/agents/run", json={"repositoryId": "../invalid", "userRequest": "Fix auth"})
        self.assertEqual(res.status_code, 400)

        # 2. Empty user request check
        res = self.client.post("/agents/run", json={"repositoryId": self.repo_id, "userRequest": "   "})
        self.assertEqual(res.status_code, 400)

        # 3. Create mock task & approval manually in service to test retrieval, approve, reject, execute
        services = get_agent_services(self.repo_id)
        task_state = services["orchestrator"].task_manager.create_task(
            user_request="Refactor get_user query to use parameterized inputs",
            repository_id=self.repo_id
        )

        # Test GET /agents/{repo_id}/tasks/{task_id}
        res_task = self.client.get(f"/agents/{self.repo_id}/tasks/{task_state.task_id}")
        self.assertEqual(res_task.status_code, 200)
        self.assertEqual(res_task.json()["task"]["task_id"], task_state.task_id)

        # Test list tasks
        res_list = self.client.get(f"/agents/{self.repo_id}/tasks")
        self.assertEqual(res_list.status_code, 200)
        self.assertTrue(len(res_list.json()["tasks"]) >= 1)

        # Create proposal and review
        fixed_code = """def get_user(user_id):
    query = "SELECT * FROM users WHERE id = %s"
    return database.execute(query, (user_id,))
"""
        proposal = {
            "summary": "Use parameterized query in get_user",
            "applied": False,
            "changes": [
                {
                    "file_path": "app.py",
                    "change_type": "modify",
                    "explanation": "Fix SQL injection with parameterized query",
                    "original_code": self.original_code,
                    "proposed_code": fixed_code
                }
            ]
        }
        review = {
            "review_summary": "Security fix looks great.",
            "overall_risk": "low",
            "recommendation": "ready_for_human_approval",
            "findings": []
        }

        approval_req = services["approval_manager"].create_approval_request(
            task_id=task_state.task_id,
            proposal=proposal,
            review=review
        )
        approval_id = approval_req["approval_id"]

        # Test GET /agents/{repo_id}/approvals/{approval_id}
        res_approval = self.client.get(f"/agents/{self.repo_id}/approvals/{approval_id}")
        self.assertEqual(res_approval.status_code, 200)
        data = res_approval.json()
        self.assertEqual(data["approval"]["status"], "pending")
        self.assertTrue(data["approval"]["proposal"])
        self.assertTrue(data["approval"]["review"])

        # Test Execute without approval -> should fail
        res_exec_unapproved = self.client.post(f"/agents/{self.repo_id}/approvals/{approval_id}/execute")
        self.assertEqual(res_exec_unapproved.status_code, 400)

        # Test Approve
        res_approve = self.client.post(f"/agents/{self.repo_id}/approvals/{approval_id}/approve")
        self.assertEqual(res_approve.status_code, 200)
        self.assertEqual(res_approve.json()["result"]["status"], "approved")

        # Test Execute after approval
        res_execute = self.client.post(f"/agents/{self.repo_id}/approvals/{approval_id}/execute")
        self.assertEqual(res_execute.status_code, 200)
        exec_result = res_execute.json()["result"]
        self.assertTrue(exec_result["success"])
        self.assertTrue(exec_result["applied"])

        # Verify source file updated on disk
        self.assertEqual(self.source_file.read_text(encoding="utf-8"), fixed_code)

        # Test Reject on a new approval request
        approval_req2 = services["approval_manager"].create_approval_request(
            task_id=task_state.task_id,
            proposal=proposal,
            review=review
        )
        approval_id2 = approval_req2["approval_id"]

        res_reject = self.client.post(
            f"/agents/{self.repo_id}/approvals/{approval_id2}/reject",
            json={"reason": "Manual user rejection"}
        )
        self.assertEqual(res_reject.status_code, 200)
        self.assertEqual(res_reject.json()["result"]["status"], "rejected")

        # Cleanup source file
        self.source_file.write_text(self.original_code, encoding="utf-8")

if __name__ == "__main__":
    unittest.main()

