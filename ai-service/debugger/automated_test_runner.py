import subprocess
import sys

from pathlib import Path


class AutomatedTestRunner:

    def __init__(self):

        print("Automated Test Runner initialized successfully!")

    def run_tests(
        self,
        patch_result: dict,
        test_file: str = None,
        timeout: int = 30
    ) -> dict:

        print("\nStarting automated test execution...")

        # STEP 1: Verify patch application
        if not patch_result.get("success"):

            return {
                "executed": False,
                "passed": False,
                "message": "Cannot run tests because patch application failed."
            }

        # STEP 2: Get temporary workspace
        workspace = Path(
            patch_result["workspace"]
        ).resolve()

        # STEP 3: Select the Python file to execute
        if test_file:

            target_file = Path(test_file)

            if not target_file.is_absolute():
                target_file = workspace / target_file

        else:

            target_file = Path(
                patch_result["temporary_file"]
            )

        target_file = target_file.resolve()

        # STEP 4: Ensure the target is inside the temporary workspace
        if not target_file.is_relative_to(workspace):

            return {
                "executed": False,
                "passed": False,
                "message": "Unsafe test path: file is outside temporary workspace."
            }

        # STEP 5: Check whether the file exists
        if not target_file.is_file():

            return {
                "executed": False,
                "passed": False,
                "message": f"Test file does not exist: {target_file}"
            }

        # STEP 6: Validate timeout
        if timeout <= 0:

            return {
                "executed": False,
                "passed": False,
                "message": "Timeout must be greater than zero."
            }

        # STEP 7: Prepare command
        command = [
            sys.executable,
            "-I",
            str(target_file)
        ]

        print("Executing:", target_file.name)
        print("Timeout:", timeout, "seconds")

        try:

            # STEP 8: Execute patched file
            result = subprocess.run(
                command,
                cwd=str(workspace),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
                check=False,
                shell=False
            )

            passed = result.returncode == 0

            print("\nTest execution completed.")

            return {
                "executed": True,
                "passed": passed,
                "return_code": result.returncode,
                "stdout": result.stdout,
                "stderr": result.stderr,
                "timed_out": False,
                "message": (
                    "Tests passed successfully."
                    if passed
                    else "Tests failed. Check stderr and return code."
                )
            }

        except subprocess.TimeoutExpired as error:

            stdout = error.stdout or ""
            stderr = error.stderr or ""

            if isinstance(stdout, bytes):
                stdout = stdout.decode("utf-8", errors="replace")

            if isinstance(stderr, bytes):
                stderr = stderr.decode("utf-8", errors="replace")

            return {
                "executed": True,
                "passed": False,
                "return_code": None,
                "stdout": stdout,
                "stderr": stderr,
                "timed_out": True,
                "message": f"Test execution exceeded {timeout} seconds."
            }

        except OSError as error:

            return {
                "executed": False,
                "passed": False,
                "message": f"Unable to execute tests: {error}"
            }


if __name__ == "__main__":

    print(
        "AutomatedTestRunner is ready. "
        "Use debugger.test_automated_test_runner to run the integration test."
    )
