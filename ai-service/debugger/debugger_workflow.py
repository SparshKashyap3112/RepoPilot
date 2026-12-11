from debugger.root_cause_analyzer import RootCauseAnalyzer
from debugger.fix_recommender import FixRecommendationEngine
from debugger.safe_patch_applier import SafePatchApplier
from debugger.automated_test_runner import AutomatedTestRunner
from debugger.fix_validator import FixValidator
from debugger.validation_report_generator import ValidationReportGenerator


class DebuggerWorkflow:

    def __init__(self):

        print("\nInitializing RepoPilot Debugger Workflow...")

        # STEP 1: Analysis modules
        self.root_cause_analyzer = RootCauseAnalyzer()
        self.fix_recommender = FixRecommendationEngine()

        # STEP 2: Validation modules
        self.patch_applier = SafePatchApplier()
        self.test_runner = AutomatedTestRunner()
        self.fix_validator = FixValidator()

        # STEP 3: Report generator
        self.report_generator = ValidationReportGenerator()

        print("RepoPilot Debugger Workflow initialized successfully!")

    def run(
        self,
        error_text: str,
        validate_fix: bool = False,
        timeout: int = 30
    ) -> dict:

        print("\n" + "=" * 55)
        print("          REPOPILOT AUTOMATED DEBUGGER")
        print("=" * 55)

        workflow_result = {

            "success": False,

            "error_analysis": None,

            "fix_recommendation": None,

            "patch_result": None,

            "test_result": None,

            "validation_result": None,

            "report_files": None,

            "message": ""
        }

        # STEP 1: Validate input
        if not error_text or not error_text.strip():

            workflow_result["message"] = (
                "Error traceback cannot be empty."
            )

            return workflow_result

        # STEP 2: Analyze error and identify root cause
        print("\n[1/6] Analyzing error and identifying root cause...")

        analysis_result = self.root_cause_analyzer.analyze(
            error_text
        )

        workflow_result["error_analysis"] = analysis_result

        if not analysis_result.get("error_details"):

            workflow_result["message"] = (
                "Error analysis did not return error details."
            )

            return workflow_result

        print("Root cause analysis completed!")

        # STEP 3: Generate fix recommendation
        print("\n[2/6] Generating fix recommendation...")

        fix_result = self.fix_recommender.recommend_fix(
            analysis_result
        )

        workflow_result["fix_recommendation"] = fix_result

        if not isinstance(fix_result, dict):

            workflow_result["message"] = (
                "Fix recommendation returned an invalid response."
            )

            return workflow_result

        print("Fix recommendation generated!")

        # STEP 4: Check whether validation was requested
        if not validate_fix:

            workflow_result["success"] = True

            workflow_result["message"] = (
                "Analysis and fix recommendation completed. "
                "Patch validation was not requested."
            )

            return workflow_result

        # STEP 5: Validate recommendation fields
        required_fields = [
            "files_to_change",
            "problematic_code",
            "recommended_code"
        ]

        missing_fields = [
            field
            for field in required_fields
            if not fix_result.get(field)
        ]

        if missing_fields:

            workflow_result["message"] = (
                "Cannot apply recommendation. Missing fields: "
                + ", ".join(missing_fields)
            )

            return workflow_result

        if not isinstance(fix_result["files_to_change"], list):

            workflow_result["message"] = (
                "files_to_change must be a list of file paths."
            )

            return workflow_result

        # STEP 6: Apply patch to temporary workspace
        print("\n[3/6] Applying recommended patch safely...")

        patch_result = self.patch_applier.apply_fix(
            fix_result
        )

        workflow_result["patch_result"] = patch_result

        if not patch_result.get("success"):

            workflow_result["message"] = (
                "Safe patch application failed: "
                + patch_result.get("message", "Unknown error")
            )

            return workflow_result

        try:

            # STEP 7: Execute patched program
            print("\n[4/6] Executing patched program...")

            test_result = self.test_runner.run_tests(
                patch_result=patch_result,
                timeout=timeout
            )

            workflow_result["test_result"] = test_result

            # STEP 8: Validate patch and execution
            print("\n[5/6] Validating patch and test results...")

            validation_result = self.fix_validator.validate_fix(
                patch_result=patch_result,
                test_result=test_result
            )

            workflow_result["validation_result"] = (
                validation_result
            )

            # STEP 9: Generate reports
            print("\n[6/6] Generating validation reports...")

            report = self.report_generator.build_report(
                patch_result=patch_result,
                test_result=test_result,
                validation_result=validation_result
            )

            report_files = self.report_generator.save_report(
                report
            )

            workflow_result["report_files"] = report_files

            workflow_result["success"] = (
                validation_result["validation_passed"]
            )

            workflow_result["message"] = (
                "Debugger workflow completed successfully."
                if workflow_result["success"]
                else "Debugger workflow completed, but validation failed."
            )

            return workflow_result

        except Exception as exc:

            # STEP 10: Handle unexpected workflow errors
            workflow_result["success"] = False

            workflow_result["message"] = (
                f"Debugger validation failed: "
                f"{type(exc).__name__}: {exc}"
            )

            return workflow_result

        finally:

            # STEP 11: Always attempt temporary workspace cleanup
            try:

                self.patch_applier.cleanup(
                    patch_result["workspace"]
                )

            except Exception as cleanup_error:

                workflow_result["cleanup_error"] = str(
                    cleanup_error
                )

                workflow_result["success"] = False

                workflow_result["message"] = (
                    "Workflow finished, but temporary workspace "
                    "cleanup failed: "
                    + str(cleanup_error)
                )


if __name__ == "__main__":

    print(
        "DebuggerWorkflow is ready. "
        "Use debugger.test_debugger_workflow for integration testing."
    )
