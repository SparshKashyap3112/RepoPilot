from debugger.safe_patch_applier import SafePatchApplier
from debugger.automated_test_runner import AutomatedTestRunner
from debugger.fix_validator import FixValidator


def main():

    applier = SafePatchApplier()
    runner = AutomatedTestRunner()
    validator = FixValidator()

    sample_fix = {

        "files_to_change": [
            "ai-service/debugger/test_cases/sample_bug.py"
        ],

        "problematic_code": "return users[user_id]",

        "recommended_code": "return users.get(user_id)"
    }

    # STEP 1: Apply patch
    patch_result = applier.apply_fix(sample_fix)

    if not patch_result.get("success"):

        print("Patch application failed!")
        print(patch_result.get("message"))
        return

    try:

        # STEP 2: Run patched program
        test_result = runner.run_tests(
            patch_result=patch_result,
            timeout=30
        )

        # STEP 3: Validate fix and detect regressions
        validation_result = validator.validate_fix(
            patch_result=patch_result,
            test_result=test_result,
            expected_output="None"
        )

        # STEP 4: Display validation report
        print("\n========== FIX VALIDATION REPORT ==========")

        print(
            "Validation Passed:",
            validation_result["validation_passed"]
        )

        print(
            "Regression Detected:",
            validation_result["regression_detected"]
        )

        print("\nIndividual Checks:")

        for check, passed in validation_result["checks"].items():

            status = "PASSED" if passed else "FAILED"

            print(f"{check}: {status}")

        print("\nFailed Checks:")

        print(
            validation_result["failed_checks"]
        )

        print("\nMessage:")

        print(
            validation_result["message"]
        )

        print("\nRegression Scope:")

        print(
            validation_result["regression_scope"]
        )

    finally:

        # STEP 5: Clean temporary workspace
        applier.cleanup(
            patch_result["workspace"]
        )


if __name__ == "__main__":

    main()
