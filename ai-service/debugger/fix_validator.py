import hashlib

from pathlib import Path


class FixValidator:

    def __init__(self):

        print("Fix Validator initialized successfully!")

    def calculate_hash(self, file_path: Path) -> str:

        # Use the same text-based hashing as SafePatchApplier.
        # This avoids Windows newline differences (CRLF/LF).
        content = file_path.read_text(encoding="utf-8")

        return hashlib.sha256(
            content.encode("utf-8")
        ).hexdigest()

    def validate_fix(
        self,
        patch_result: dict,
        test_result: dict,
        expected_output: str = None
    ) -> dict:

        print("\nStarting fix validation...")

        checks = {}

        # CHECK 1: Patch application
        checks["patch_applied"] = (
            patch_result.get("success") is True
        )

        if not checks["patch_applied"]:

            return self.build_report(
                checks,
                "Patch application failed."
            )

        # CHECK 2: Verify original file
        original_file = Path(
            patch_result["original_file"]
        )

        if original_file.is_file():

            current_original_hash = self.calculate_hash(
                original_file
            )

            checks["original_unchanged"] = (
                current_original_hash
                == patch_result.get("original_hash")
            )

        else:

            checks["original_unchanged"] = False

        # CHECK 3: Verify temporary patched file
        temporary_file = Path(
            patch_result["temporary_file"]
        )

        if temporary_file.is_file():

            current_modified_hash = self.calculate_hash(
                temporary_file
            )

            checks["patched_file_exists"] = True

            checks["patched_file_hash_valid"] = (
                current_modified_hash
                == patch_result.get("modified_hash")
            )

        else:

            checks["patched_file_exists"] = False
            checks["patched_file_hash_valid"] = False

        # CHECK 4: Verify test execution
        checks["tests_executed"] = (
            test_result.get("executed") is True
        )

        checks["tests_passed"] = (
            test_result.get("passed") is True
        )

        # A timeout is a failure only when timed_out is True.
        checks["tests_timed_out"] = (
            test_result.get("timed_out", False) is not True
        )

        checks["successful_exit_code"] = (
            test_result.get("return_code") == 0
        )

        # CHECK 5: Verify expected output
        if expected_output is not None:

            actual_output = test_result.get(
                "stdout", ""
            ).strip()

            checks["expected_output_matched"] = (
                actual_output == expected_output.strip()
            )

        # CHECK 6: Verify diff exists
        checks["diff_available"] = bool(
            patch_result.get("diff")
        )

        # CHECK 7: Detect failed validation checks
        failed_checks = [
            name
            for name, passed in checks.items()
            if not passed
        ]

        regression_detected = len(failed_checks) > 0

        return self.build_report(
            checks,
            "Validation completed.",
            regression_detected
        )

    def build_report(
        self,
        checks: dict,
        message: str,
        regression_detected: bool = True
    ) -> dict:

        validation_passed = (
            len(checks) > 0
            and all(checks.values())
            and not regression_detected
        )

        return {

            "validation_passed": validation_passed,

            "regression_detected": regression_detected,

            "checks": checks,

            "failed_checks": [
                name
                for name, passed in checks.items()
                if not passed
            ],

            "message": message,

            "regression_scope": (
                "No regression detected by the available checks."
                if validation_passed
                else "One or more validation checks failed."
            )
        }


if __name__ == "__main__":

    print(
        "FixValidator is ready. "
        "Use debugger.test_fix_validator for integration testing."
    )
