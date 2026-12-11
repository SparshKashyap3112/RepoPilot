from debugger.safe_patch_applier import SafePatchApplier
from debugger.automated_test_runner import AutomatedTestRunner


def main():

    applier = SafePatchApplier()
    runner = AutomatedTestRunner()

    sample_fix = {

        "files_to_change": [
            "ai-service/debugger/test_cases/sample_bug.py"
        ],

        "problematic_code": "return users[user_id]",

        "recommended_code": "return users.get(user_id)"
    }

    # STEP 1: Apply patch to temporary workspace
    patch_result = applier.apply_fix(sample_fix)

    if not patch_result.get("success"):

        print("Patch application failed!")
        print(patch_result.get("message"))
        return

    try:

        # STEP 2: Run tests against patched file
        test_result = runner.run_tests(
            patch_result=patch_result,
            timeout=30
        )

        # STEP 3: Display test report
        print("\n========== AUTOMATED TEST REPORT ==========")

        print("Executed:", test_result.get("executed"))
        print("Passed:", test_result.get("passed"))
        print("Message:", test_result.get("message"))

        print("\nReturn Code:")
        print(test_result.get("return_code"))

        print("\nStandard Output:")
        print(test_result.get("stdout", ""))

        print("\nStandard Error:")
        print(test_result.get("stderr", ""))

        print("\nTimed Out:")
        print(test_result.get("timed_out", False))

    finally:

        # STEP 4: Always clean temporary workspace
        applier.cleanup(patch_result["workspace"])


if __name__ == "__main__":

    main()
