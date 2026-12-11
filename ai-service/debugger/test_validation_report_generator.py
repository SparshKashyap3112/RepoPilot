from debugger.safe_patch_applier import SafePatchApplier
from debugger.automated_test_runner import AutomatedTestRunner
from debugger.fix_validator import FixValidator
from debugger.validation_report_generator import ValidationReportGenerator


def main():

    applier = SafePatchApplier()
    runner = AutomatedTestRunner()
    validator = FixValidator()
    report_generator = ValidationReportGenerator()

    sample_fix = {

        "files_to_change": [
            "ai-service/debugger/test_cases/sample_bug.py"
        ],

        "problematic_code": "return users[user_id]",

        "recommended_code": "return users.get(user_id)"
    }

    # STEP 1: Apply the recommended fix
    patch_result = applier.apply_fix(sample_fix)

    if not patch_result.get("success"):

        print("Patch application failed!")
        print(patch_result.get("message"))
        return

    try:

        # STEP 2: Execute patched program
        test_result = runner.run_tests(
            patch_result=patch_result,
            timeout=30
        )

        # STEP 3: Validate patch and test results
        validation_result = validator.validate_fix(
            patch_result=patch_result,
            test_result=test_result,
            expected_output="None"
        )

        # STEP 4: Build structured report
        report = report_generator.build_report(
            patch_result=patch_result,
            test_result=test_result,
            validation_result=validation_result
        )

        # STEP 5: Save JSON and Markdown reports
        saved_files = report_generator.save_report(
            report
        )

        # STEP 6: Display final report summary
        print("\n========== REPOPILOT VALIDATION REPORT ==========")

        print(
            "Validation Passed:",
            report["summary"]["validation_passed"]
        )

        print(
            "Regression Detected:",
            report["summary"]["regression_detected"]
        )

        print(
            "Tests Passed:",
            report["summary"]["tests_passed"]
        )

        print("\nGenerated Files:")

        print("JSON:", saved_files["json_report"])

        print("Markdown:", saved_files["markdown_report"])

        print("\nFailed Checks:")

        print(report["failed_checks"])

    finally:

        # STEP 7: Clean temporary workspace
        applier.cleanup(
            patch_result["workspace"]
        )


if __name__ == "__main__":

    main()
