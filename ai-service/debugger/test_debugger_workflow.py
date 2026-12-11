from debugger.debugger_workflow import DebuggerWorkflow


# STEP 1: Create a realistic traceback from sample_bug.py
sample_error = r"""
Traceback (most recent call last):
  File "debugger/test_cases/sample_bug.py", line 14, in <module>
    print(service.get_user(3))
  File "debugger/test_cases/sample_bug.py", line 9, in get_user
    return users[user_id]
KeyError: 3
"""


def main():

    print("\n" + "=" * 60)
    print("       REPOPILOT END-TO-END DEBUGGER TEST")
    print("=" * 60)

    # STEP 2: Initialize workflow
    workflow = DebuggerWorkflow()

    # STEP 3: Run complete workflow
    # validate_fix=True enables temporary patching and testing.
    result = workflow.run(
        error_text=sample_error,
        validate_fix=True,
        timeout=30
    )

    # STEP 4: Display final result
    print("\n" + "=" * 60)
    print("             FINAL WORKFLOW RESULT")
    print("=" * 60)

    print("\nSuccess:", result.get("success"))
    print("Message:", result.get("message"))

    # STEP 5: Display root cause
    analysis = result.get("error_analysis") or {}
    root_cause = analysis.get("root_cause_analysis") or {}

    print("\nRoot Cause:")
    if isinstance(root_cause, dict):
        print(root_cause.get("summary", "Summary unavailable"))
    else:
        print(root_cause)

    # STEP 6: Display recommended fix
    recommendation = result.get("fix_recommendation") or {}

    print("\nRecommended Code:")
    print(
        recommendation.get(
            "recommended_code",
            "No recommendation available"
        )
    )

    # STEP 7: Display test result
    test_result = result.get("test_result")

    if test_result:
        print("\nTest Executed:", test_result.get("executed"))
        print("Test Passed:", test_result.get("passed"))
        print("Return Code:", test_result.get("return_code"))

    # STEP 8: Display validation
    validation = result.get("validation_result")

    if validation:
        print(
            "\nValidation Passed:",
            validation.get("validation_passed")
        )

        print(
            "Regression Detected:",
            validation.get("regression_detected")
        )

    # STEP 9: Display report locations
    print("\nGenerated Reports:")
    print(result.get("report_files"))

    print("\n" + "=" * 60)


if __name__ == "__main__":
    main()
