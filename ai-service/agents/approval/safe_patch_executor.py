import difflib

from code_review.patch_validator import PatchValidator
from code_review.patch_applier import PatchApplier


class SafePatchExecutor:
    """
    Executes approved code proposals through the existing
    Phase 4 PatchValidator and PatchApplier.

    This class never writes files directly.
    """

    def __init__(
        self,
        repository_path,
        approval_manager,
        patch_validator=None,
        patch_applier=None
    ):

        self.repository_path = str(repository_path)
        self.approval_manager = approval_manager

        self.patch_validator = (
            patch_validator or PatchValidator()
        )

        self.patch_applier = (
            patch_applier or PatchApplier()
        )

    def _build_patch(self, change):

        file_path = change.get("file_path")
        change_type = change.get("change_type")

        if change_type != "modify":
            raise ValueError(
                "SafePatchExecutor currently supports modify operations only."
            )

        original_code = change.get("original_code", "")
        fixed_code = change.get("proposed_code", "")

        if not isinstance(original_code, str):
            raise ValueError("Original code must be a string.")

        if not isinstance(fixed_code, str) or not fixed_code.strip():
            raise ValueError("Proposed code must be a non-empty string.")

        diff_lines = difflib.unified_diff(
            original_code.splitlines(keepends=True),
            fixed_code.splitlines(keepends=True),
            fromfile=f"a/{file_path}",
            tofile=f"b/{file_path}"
        )

        unified_diff = "".join(diff_lines)

        if not unified_diff:
            raise ValueError(
                f"No actual code changes detected for {file_path}."
            )

        return {
            "file_path": file_path,
            "original_code": original_code,
            "fixed_code": fixed_code,
            "unified_diff": unified_diff
        }

    def _rollback_applied(self, applied_patches):

        rollback_results = []

        for result in reversed(applied_patches):

            rollback_result = self.patch_applier.rollback(
                self.repository_path,
                result["file_path"],
                result["backup_path"],
                result["fixed_hash"]
            )

            rollback_results.append(rollback_result)

        return rollback_results

    def execute_approved(self, approval_id):

        # Step 1: Verify that a human approved this request.
        approval = self.approval_manager.get_approval(
            approval_id
        )

        if approval["status"] != "approved":

            return {
                "success": False,
                "status": "approval_required",
                "message": "Human approval is required before applying patches.",
                "applied": False,
                "results": []
            }

        # Step 2: Retrieve the immutable approved proposal.
        try:

            proposal = self.approval_manager.get_approved_proposal(
                approval_id
            )

        except (KeyError, ValueError) as error:

            return {
                "success": False,
                "status": "failed",
                "message": str(error),
                "applied": False,
                "results": []
            }

        changes = proposal.get("changes")

        if not isinstance(changes, list) or not changes:

            return {
                "success": False,
                "status": "failed",
                "message": "Approved proposal contains no changes.",
                "applied": False,
                "results": []
            }

        # Step 3: Prepare and validate every patch before applying.
        validated_patches = []

        try:

            for change in changes:

                patch = self._build_patch(change)

                validation = self.patch_validator.validate_patch(
                    self.repository_path,
                    patch
                )

                if not isinstance(validation, dict):
                    raise ValueError(
                        "PatchValidator returned an invalid response."
                    )

                if not validation.get("valid", False):

                    return {
                        "success": False,
                        "status": "validation_failed",
                        "message": (
                            f"Patch validation failed for "
                            f"{patch['file_path']}."
                        ),
                        "errors": validation.get("errors", []),
                        "applied": False,
                        "results": []
                    }

                validated_patches.append({
                    "patch": patch,
                    "validation": validation
                })

        except Exception as error:

            return {
                "success": False,
                "status": "validation_failed",
                "message": str(error),
                "applied": False,
                "results": []
            }

        # Step 4: Apply validated patches through Phase 4.
        applied_patches = []

        for item in validated_patches:

            try:

                result = self.patch_applier.apply_patch(
                    self.repository_path,
                    item["patch"],
                    item["validation"],
                    approved=True
                )

            except Exception as error:

                result = {
                    "success": False,
                    "message": str(error),
                    "applied": False
                }

            if not result.get("success") or not result.get("applied"):

                # Step 5: Roll back earlier successful applications.
                rollback_results = self._rollback_applied(
                    applied_patches
                )

                rollback_success = all(
                    item.get("success", False)
                    for item in rollback_results
                )

                return {
                    "success": False,
                    "status": "application_failed",
                    "message": result.get(
                        "message",
                        "Patch application failed."
                    ),
                    "applied": False,
                    "results": applied_patches,
                    "rollback_results": rollback_results,
                    "rollback_success": rollback_success
                }

            applied_patches.append(result)

        return {
            "success": True,
            "status": "completed",
            "message": "All approved patches were applied successfully.",
            "applied": True,
            "results": applied_patches,
            "rollback_results": []
        }
