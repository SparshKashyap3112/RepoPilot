import json

from datetime import datetime
from pathlib import Path


class ValidationReportGenerator:

    def __init__(self):

        self.debugger_dir = Path(__file__).resolve().parent
        self.reports_dir = self.debugger_dir / "reports"

        self.reports_dir.mkdir(
            parents=True,
            exist_ok=True
        )

        print("Validation Report Generator initialized successfully!")

    def build_report(
        self,
        patch_result: dict,
        test_result: dict,
        validation_result: dict
    ) -> dict:

        timestamp = datetime.now().astimezone()

        report = {

            "report_type": "RepoPilot Fix Validation Report",

            "generated_at": timestamp.isoformat(),

            "summary": {

                "validation_passed": validation_result.get(
                    "validation_passed", False
                ),

                "regression_detected": validation_result.get(
                    "regression_detected", True
                ),

                "tests_passed": test_result.get(
                    "passed", False
                ),

                "tests_executed": test_result.get(
                    "executed", False
                ),

                "message": validation_result.get(
                    "message", "No validation message available."
                ),

                "regression_scope": validation_result.get(
                    "regression_scope", "Not evaluated."
                )
            },

            "patch_details": {

                "success": patch_result.get("success", False),

                "original_file": patch_result.get(
                    "original_file"
                ),

                "temporary_file": patch_result.get(
                    "temporary_file"
                ),

                "original_unchanged": patch_result.get(
                    "original_unchanged", False
                ),

                "diff": patch_result.get("diff", "")
            },

            "test_details": {

                "executed": test_result.get("executed", False),

                "passed": test_result.get("passed", False),

                "return_code": test_result.get("return_code"),

                "timed_out": test_result.get("timed_out", False),

                "stdout": test_result.get("stdout", ""),

                "stderr": test_result.get("stderr", ""),

                "message": test_result.get("message", "")
            },

            "validation_checks": validation_result.get(
                "checks", {}
            ),

            "failed_checks": validation_result.get(
                "failed_checks", []
            )
        }

        return report

    def generate_markdown(self, report: dict) -> str:

        summary = report["summary"]
        patch = report["patch_details"]
        tests = report["test_details"]

        validation_status = (
            "PASSED"
            if summary["validation_passed"]
            else "FAILED"
        )

        regression_status = (
            "DETECTED"
            if summary["regression_detected"]
            else "NOT DETECTED"
        )

        lines = [

            "# RepoPilot - Fix Validation Report",

            "",

            f"**Generated At:** {report['generated_at']}",

            "",

            "## 1. Validation Summary",

            f"- Validation Status: {validation_status}",

            f"- Regression Status: {regression_status}",

            f"- Tests Executed: {tests['executed']}",

            f"- Tests Passed: {tests['passed']}",

            f"- Return Code: {tests['return_code']}",

            f"- Timed Out: {tests['timed_out']}",

            f"- Message: {summary['message']}",

            "",

            "## 2. Patch Details",

            f"- Patch Applied: {patch['success']}",

            f"- Original File: {patch['original_file']}",

            f"- Original Unchanged: {patch['original_unchanged']}",

            "",

            "### Unified Diff",

            "```diff",

            patch["diff"].rstrip(),

            "```",

            "",

            "## 3. Automated Test Results",

            "### Standard Output",

            "```text",

            tests["stdout"].rstrip(),

            "```",

            "",

            "### Standard Error",

            "```text",

            tests["stderr"].rstrip(),

            "```",

            "",

            "## 4. Validation Checks",

            "| Check | Result |",

            "|---|---|"
        ]

        for check, passed in report["validation_checks"].items():

            status = "PASSED" if passed else "FAILED"

            lines.append(
                f"| {check} | {status} |"
            )

        lines.extend([

            "",

            "## 5. Failed Checks",

        ])

        if report["failed_checks"]:

            for check in report["failed_checks"]:

                lines.append(f"- {check}")

        else:

            lines.append("- None")

        lines.extend([

            "",

            "## 6. Regression Assessment",

            summary["regression_scope"],

            "",

            "> This report reflects only the checks and tests executed. "
            "It does not guarantee the absence of all possible regressions.",

            ""
        ])

        return "\n".join(lines)

    def save_report(self, report: dict) -> dict:

        timestamp = datetime.now().strftime(
            "%Y%m%d_%H%M%S"
        )

        json_path = self.reports_dir / (
            f"validation_report_{timestamp}.json"
        )

        markdown_path = self.reports_dir / (
            f"validation_report_{timestamp}.md"
        )

        # Save machine-readable JSON
        with json_path.open(
            "w",
            encoding="utf-8"
        ) as file:

            json.dump(
                report,
                file,
                indent=4,
                ensure_ascii=False
            )

        # Save human-readable Markdown
        markdown_content = self.generate_markdown(
            report
        )

        markdown_path.write_text(
            markdown_content,
            encoding="utf-8"
        )

        print("\nValidation reports saved successfully!")

        return {

            "json_report": str(json_path),

            "markdown_report": str(markdown_path)
        }


if __name__ == "__main__":

    print(
        "ValidationReportGenerator is ready. "
        "Use debugger.test_validation_report_generator "
        "for integration testing."
    )
