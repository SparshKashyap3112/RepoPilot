import difflib
import hashlib
import shutil
import tempfile

from pathlib import Path


class SafePatchApplier:

    def __init__(self):

        # ai-service directory
        self.ai_service_root = Path(__file__).resolve().parents[1]

        # RepoPilot root directory
        self.repository_root = self.ai_service_root.parent

        print("Safe Patch Applier initialized successfully!")

    def calculate_hash(self, content: str) -> str:

        return hashlib.sha256(
            content.encode("utf-8")
        ).hexdigest()

    def resolve_file_path(self, file_path: str) -> Path:

        path = Path(file_path)

        if path.is_absolute():
            resolved = path.resolve()
        else:
            normalized = file_path.replace("\\", "/")

            if normalized.startswith("ai-service/"):
                resolved = (
                    self.repository_root / normalized
                ).resolve()
            else:
                resolved = (
                    self.ai_service_root / normalized
                ).resolve()

        # Prevent paths outside the repository
        if not resolved.is_relative_to(self.repository_root):
            raise ValueError(
                "Unsafe file path: outside repository"
            )

        if not resolved.is_file():
            raise FileNotFoundError(
                f"Target file does not exist: {resolved}"
            )

        return resolved

    def apply_fix(self, fix_result: dict) -> dict:

        print("\nPreparing safe patch application...")

        # STEP 1: Extract recommendation
        files_to_change = fix_result.get(
            "files_to_change", []
        )

        problematic_code = fix_result.get(
            "problematic_code", ""
        )

        recommended_code = fix_result.get(
            "recommended_code", ""
        )

        if len(files_to_change) != 1:
            return {
                "success": False,
                "message": (
                    "This version supports exactly one target file."
                )
            }

        if not problematic_code or not recommended_code:
            return {
                "success": False,
                "message": "Missing original or recommended code."
            }

        # STEP 2: Resolve target file
        try:
            original_file = self.resolve_file_path(
                files_to_change[0]
            )

        except (ValueError, FileNotFoundError) as error:
            return {
                "success": False,
                "message": str(error)
            }

        # STEP 3: Read original source
        original_content = original_file.read_text(
            encoding="utf-8"
        )

        original_hash = self.calculate_hash(
            original_content
        )

        # STEP 4: Verify exact code occurrence
        occurrences = original_content.count(
            problematic_code
        )

        if occurrences != 1:
            return {
                "success": False,
                "message": (
                    f"Expected exactly one occurrence of "
                    f"problematic code, found {occurrences}."
                )
            }

        # STEP 5: Generate modified content in memory
        modified_content = original_content.replace(
            problematic_code,
            recommended_code,
            1
        )

        # STEP 6: Create temporary workspace
        workspace = Path(
            tempfile.mkdtemp(prefix="repopilot_fix_")
        )

        relative_path = original_file.relative_to(
            self.repository_root
        )

        temporary_file = workspace / relative_path

        temporary_file.parent.mkdir(
            parents=True,
            exist_ok=True
        )

        shutil.copy2(
            original_file,
            temporary_file
        )

        # STEP 7: Apply replacement only to temporary copy
        temporary_file.write_text(
            modified_content,
            encoding="utf-8"
        )

        # STEP 8: Generate unified diff
        diff = "".join(
            difflib.unified_diff(
                original_content.splitlines(keepends=True),
                modified_content.splitlines(keepends=True),
                fromfile=str(relative_path),
                tofile=str(relative_path) + " (temporary fix)"
            )
        )

        # STEP 9: Verify original remains unchanged
        current_original = original_file.read_text(
            encoding="utf-8"
        )

        original_unchanged = (
            self.calculate_hash(current_original)
            == original_hash
        )

        if not original_unchanged:

            shutil.rmtree(
                workspace,
                ignore_errors=True
            )

            return {
                "success": False,
                "message": "Original source changed unexpectedly."
            }

        print("Patch applied to temporary workspace!")
        print("Original repository remains unchanged.")

        return {
            "success": True,
            "message": "Patch successfully applied to temporary copy.",
            "original_file": str(original_file),
            "temporary_file": str(temporary_file),
            "workspace": str(workspace),
            "original_hash": original_hash,
            "modified_hash": self.calculate_hash(
                modified_content
            ),
            "diff": diff,
            "original_unchanged": original_unchanged
        }

    def cleanup(self, workspace: str):

        # Remove temporary workspace after validation
        shutil.rmtree(
            workspace,
            ignore_errors=True
        )

        print("Temporary workspace cleaned up!")


if __name__ == "__main__":

    applier = SafePatchApplier()

    sample_fix = {
        "files_to_change": [
            "ai-service/debugger/test_cases/sample_bug.py"
        ],

        "problematic_code": "return users[user_id]",

        "recommended_code": "return users.get(user_id)"
    }

    result = applier.apply_fix(sample_fix)

    print("\n========== PATCH APPLICATION RESULT ==========")

    print("Success:", result.get("success"))
    print("Message:", result.get("message"))

    if result.get("success"):

        print("\nUnified Diff:")
        print(result["diff"])

        print("\nOriginal unchanged:",
              result["original_unchanged"])

        # Clean up the temporary workspace
        applier.cleanup(result["workspace"])
