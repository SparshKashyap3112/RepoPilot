import unittest
from unittest.mock import Mock

from debugger.debugger_workflow import DebuggerWorkflow


class TestDebuggerWorkflowFailures(unittest.TestCase):

    def setUp(self):

        self.workflow = DebuggerWorkflow.__new__(DebuggerWorkflow)

        self.workflow.root_cause_analyzer = Mock()
        self.workflow.fix_recommender = Mock()
        self.workflow.patch_applier = Mock()
        self.workflow.test_runner = Mock()
        self.workflow.fix_validator = Mock()
        self.workflow.report_generator = Mock()

    def configure_valid_analysis(self):

        self.workflow.root_cause_analyzer.analyze.return_value = {
            "error_details": {"error_type": "KeyError"},
            "root_cause_analysis": {
                "summary": "Missing dictionary key"
            },
            "relevant_code": [],
            "results_found": 1
        }

        self.workflow.fix_recommender.recommend_fix.return_value = {
            "files_to_change": ["sample_bug.py"],
            "problematic_code": "return users[user_id]",
            "recommended_code": "return users.get(user_id)"
        }

    # TEST 1: Empty traceback
    def test_empty_traceback(self):

        result = self.workflow.run(
            error_text="",
            validate_fix=True
        )

        self.assertFalse(result["success"])
        self.workflow.root_cause_analyzer.analyze.assert_not_called()

    # TEST 2: Missing error details
    def test_missing_error_details(self):

        self.workflow.root_cause_analyzer.analyze.return_value = {
            "error_details": None
        }

        result = self.workflow.run(
            error_text="ValueError",
            validate_fix=True
        )

        self.assertFalse(result["success"])
        self.workflow.fix_recommender.recommend_fix.assert_not_called()

    # TEST 3: Incomplete fix recommendation
    def test_incomplete_fix_recommendation(self):

        self.workflow.root_cause_analyzer.analyze.return_value = {
            "error_details": {"error_type": "KeyError"}
        }

        self.workflow.fix_recommender.recommend_fix.return_value = {
            "recommended_code": "return users.get(user_id)"
        }

        result = self.workflow.run(
            error_text="KeyError: 3",
            validate_fix=True
        )

        self.assertFalse(result["success"])
        self.assertIn("Missing fields", result["message"])
        self.workflow.patch_applier.apply_fix.assert_not_called()

    # TEST 4: Analysis-only mode
    def test_analysis_only_mode(self):

        self.configure_valid_analysis()

        result = self.workflow.run(
            error_text="KeyError: 3",
            validate_fix=False
        )

        self.assertTrue(result["success"])
        self.assertIsNone(result["patch_result"])
        self.workflow.patch_applier.apply_fix.assert_not_called()

    # TEST 5: Patch application failure
    def test_patch_application_failure(self):

        self.configure_valid_analysis()

        self.workflow.patch_applier.apply_fix.return_value = {
            "success": False,
            "message": "Patch could not be applied."
        }

        result = self.workflow.run(
            error_text="KeyError: 3",
            validate_fix=True
        )

        self.assertFalse(result["success"])
        self.assertIn("Safe patch application failed", result["message"])
        self.workflow.test_runner.run_tests.assert_not_called()

    # TEST 6: Automated test failure
    def test_automated_test_failure(self):

        self.configure_valid_analysis()

        self.workflow.patch_applier.apply_fix.return_value = {
            "success": True,
            "workspace": "temporary_workspace"
        }

        self.workflow.test_runner.run_tests.return_value = {
            "executed": True,
            "passed": False,
            "return_code": 1,
            "timed_out": False,
            "stdout": "",
            "stderr": "Test failed"
        }

        self.workflow.fix_validator.validate_fix.return_value = {
            "validation_passed": False,
            "regression_detected": True
        }

        self.workflow.report_generator.build_report.return_value = {}

        self.workflow.report_generator.save_report.return_value = {
            "json_report": "test.json",
            "markdown_report": "test.md"
        }

        result = self.workflow.run(
            error_text="KeyError: 3",
            validate_fix=True
        )

        self.assertFalse(result["success"])
        self.assertFalse(result["test_result"]["passed"])

        self.workflow.patch_applier.cleanup.assert_called_once_with(
            "temporary_workspace"
        )

    # TEST 7: Workspace cleanup after unexpected exception
    def test_workspace_cleanup_after_exception(self):

        self.configure_valid_analysis()

        self.workflow.patch_applier.apply_fix.return_value = {
            "success": True,
            "workspace": "temporary_workspace"
        }

        self.workflow.test_runner.run_tests.side_effect = RuntimeError(
            "Simulated test runner failure"
        )

        result = self.workflow.run(
            error_text="KeyError: 3",
            validate_fix=True
        )

        self.assertFalse(result["success"])

        self.assertIn(
            "RuntimeError",
            result["message"]
        )

        self.workflow.patch_applier.cleanup.assert_called_once_with(
            "temporary_workspace"
        )

    # TEST 8: Cleanup failure handling
    def test_cleanup_failure(self):

        self.configure_valid_analysis()

        self.workflow.patch_applier.apply_fix.return_value = {
            "success": True,
            "workspace": "temporary_workspace"
        }

        self.workflow.test_runner.run_tests.return_value = {
            "executed": True,
            "passed": True,
            "return_code": 0,
            "timed_out": False,
            "stdout": "Success",
            "stderr": ""
        }

        self.workflow.fix_validator.validate_fix.return_value = {
            "validation_passed": True,
            "regression_detected": False
        }

        self.workflow.report_generator.build_report.return_value = {}

        self.workflow.report_generator.save_report.return_value = {
            "json_report": "test.json",
            "markdown_report": "test.md"
        }

        self.workflow.patch_applier.cleanup.side_effect = OSError(
            "Simulated cleanup failure"
        )

        result = self.workflow.run(
            error_text="KeyError: 3",
            validate_fix=True
        )

        self.assertFalse(result["success"])

        self.assertIn(
            "cleanup failed",
            result["message"]
        )

        self.assertIn(
            "Simulated cleanup failure",
            result["cleanup_error"]
        )
        
if __name__ == "__main__":

    unittest.main(verbosity=2)
