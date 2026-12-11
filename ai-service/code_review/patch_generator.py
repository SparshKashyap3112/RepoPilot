import json
import re
import difflib

from chatbot.llm import LLM


class PatchGenerator:

    def __init__(self):
        self.llm = LLM()

    def generate_patch(
        self,
        file_path: str,
        original_code: str,
        finding: dict
    ) -> dict:

        if not original_code.strip():
            raise ValueError("Original code cannot be empty.")

        if not finding:
            raise ValueError("Review finding is required.")

        prompt = f"""
You are an expert software engineer.

Your task is to fix the specific code issue described below.

FILE:
{file_path}

ISSUE:
{finding.get("title", "")}

CATEGORY:
{finding.get("category", "")}

DESCRIPTION:
{finding.get("description", "")}

RECOMMENDATION:
{finding.get("recommendation", "")}

ORIGINAL SOURCE CODE:
{original_code}

RULES:
1. Return the complete corrected source file.
2. Preserve existing functionality.
3. Make only changes necessary to fix the reported issue.
4. Do not omit unrelated functions or imports.
5. Do not use markdown code fences.
6. Return valid JSON with this exact structure:

{{
    "explanation": "Explanation of changes",
    "fixed_code": "Complete corrected source code"
}}
"""

        response = self.llm.generate_response(prompt)

        result = self._parse_response(response)

        fixed_code = result.get("fixed_code")

        if not isinstance(fixed_code, str) or not fixed_code.strip():
            raise ValueError("LLM did not generate valid fixed code.")

        unified_diff = self._create_diff(
            file_path,
            original_code,
            fixed_code
        )

        return {
            "file_path": file_path,
            "explanation": result.get("explanation", ""),
            "original_code": original_code,
            "fixed_code": fixed_code,
            "unified_diff": unified_diff,
            "requires_validation": True,
            "applied": False
        }

    def _parse_response(self, response: str) -> dict:

        response = response.strip()

        response = re.sub(
            r"^```(?:json)?\s*|\s*```$",
            "",
            response
        )

        try:
            result = json.loads(response)
        except json.JSONDecodeError as error:
            raise ValueError(
                "Unable to parse patch generator response as JSON."
            ) from error

        if not isinstance(result, dict):
            raise ValueError("Invalid patch response.")

        return result

    def _create_diff(
        self,
        file_path: str,
        original_code: str,
        fixed_code: str
    ) -> str:

        diff = difflib.unified_diff(
            original_code.splitlines(keepends=True),
            fixed_code.splitlines(keepends=True),
            fromfile=f"a/{file_path}",
            tofile=f"b/{file_path}"
        )

        return "".join(diff)


if __name__ == "__main__":

    generator = PatchGenerator()

    original_code = '''\
def get_user(user_id):
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return database.execute(query)
'''

    finding = {
        "title": "SQL Injection Vulnerability",
        "category": "security",
        "severity": "high",
        "description": "User input is concatenated directly into SQL.",
        "recommendation": "Use parameterized SQL queries."
    }

    print("\n========== AI PATCH GENERATION ==========")

    try:

        result = generator.generate_patch(
            file_path="app.py",
            original_code=original_code,
            finding=finding
        )

        print("\nExplanation:")
        print(result["explanation"])

        print("\nGenerated Patch:")
        print(result["unified_diff"])

        print("\nPatch generated successfully.")
        print("Applied:", result["applied"])

    except Exception as error:
        print("Patch generation failed:", error)

