import hashlib
import os
import tempfile
import uuid

from pathlib import Path


class PatchApplier:

    def apply_patch(
        self,
        repository_path: str,
        patch: dict,
        validation_result: dict,
        approved: bool = False
    ) -> dict:

        # Explicit approval is mandatory
        if approved is not True:
            return {
                "success": False,
                "message": "Patch application requires explicit user approval.",
                "applied": False
            }

        if not validation_result.get("valid"):
            return {
                "success": False,
                "message": "Patch has not passed validation.",
                "applied": False
            }

        repository = Path(repository_path).resolve()

        try:
            target = (repository / patch["file_path"]).resolve()
            target.relative_to(repository)
        except (ValueError, OSError, KeyError):
            return {
                "success": False,
                "message": "Invalid target file path.",
                "applied": False
            }

        if not target.is_file():
            return {
                "success": False,
                "message": "Target file does not exist.",
                "applied": False
            }

        original_code = patch["original_code"]
        fixed_code = patch["fixed_code"]

        # Recheck the current file before applying
        try:
            current_code = target.read_text(encoding="utf-8")
        except (OSError, UnicodeError) as error:
            return {
                "success": False,
                "message": f"Unable to read target file: {error}",
                "applied": False
            }

        if current_code != original_code:
            return {
                "success": False,
                "message": "Source file changed after validation. Validate again.",
                "applied": False
            }

        if self._hash(current_code) != validation_result.get("original_hash"):
            return {
                "success": False,
                "message": "Original file hash mismatch.",
                "applied": False
            }

        if self._hash(fixed_code) != validation_result.get("fixed_hash"):
            return {
                "success": False,
                "message": "Fixed code hash mismatch.",
                "applied": False
            }

        # Create a backup before modifying the source
        backup_dir = repository / ".repopilot" / "backups"

        try:
            backup_dir.mkdir(parents=True, exist_ok=True)

            backup_path = backup_dir / (
                f"{target.name}.{uuid.uuid4().hex}.bak"
            )

            backup_path.write_bytes(
                current_code.encode("utf-8")
            )

            # Write fixed code to a temporary file
            temp_path = None

            try:
                with tempfile.NamedTemporaryFile(
                    mode="w",
                    encoding="utf-8",
                    newline="",
                    dir=target.parent,
                    delete=False
                ) as temp_file:

                    temp_file.write(fixed_code)
                    temp_path = Path(temp_file.name)

                # Atomic replacement
                os.replace(temp_path, target)

            except Exception:
                if temp_path and temp_path.exists():
                    temp_path.unlink()

                raise

        except Exception as error:
            return {
                "success": False,
                "message": f"Patch application failed: {error}",
                "applied": False
            }

        return {
            "success": True,
            "message": "Patch applied successfully.",
            "file_path": str(target),
            "backup_path": str(backup_path),
            "fixed_hash": self._hash(fixed_code),
            "applied": True
        }

    def rollback(
        self,
        repository_path: str,
        target_path: str,
        backup_path: str,
        expected_current_hash: str
    ) -> dict:

        repository = Path(repository_path).resolve()
        backup_dir = (repository / ".repopilot" / "backups").resolve()

        try:
            target = Path(target_path).resolve()
            target.relative_to(repository)

            backup = Path(backup_path).resolve()
            backup.relative_to(backup_dir)

        except (ValueError, OSError):
            return {
                "success": False,
                "message": "Invalid target or backup path."
            }

        if not target.is_file() or not backup.is_file():
            return {
                "success": False,
                "message": "Target file or backup does not exist."
            }

        try:
            current_code = target.read_text(encoding="utf-8")

            if self._hash(current_code) != expected_current_hash:
                return {
                    "success": False,
                    "message": "Target file has changed. Rollback cancelled."
                }

            backup_content = backup.read_bytes()

            # Verify backup contains valid UTF-8 source
            backup_content.decode("utf-8")

            temp_path = None

            try:
                with tempfile.NamedTemporaryFile(
                    mode="wb",
                    dir=target.parent,
                    delete=False
                ) as temp_file:

                    temp_file.write(backup_content)
                    temp_path = Path(temp_file.name)

                os.replace(temp_path, target)

            except Exception:
                if temp_path and temp_path.exists():
                    temp_path.unlink()

                raise

        except Exception as error:
            return {
                "success": False,
                "message": f"Rollback failed: {error}"
            }

        return {
            "success": True,
            "message": "Rollback completed successfully.",
            "restored_file": str(target)
        }

    def _hash(self, content: str) -> str:

        return hashlib.sha256(
            content.encode("utf-8")
        ).hexdigest()


if __name__ == "__main__":

    import difflib
    import tempfile

    applier = PatchApplier()

    original_code = '''\
def get_user(user_id):
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return database.execute(query)
'''

    fixed_code = '''\
def get_user(user_id):
    query = "SELECT * FROM users WHERE id = %s"
    return database.execute(query, (user_id,))
'''

    with tempfile.TemporaryDirectory() as temp_dir:

        repository = Path(temp_dir)
        source_file = repository / "app.py"

        source_file.write_text(
            original_code,
            encoding="utf-8"
        )

        unified_diff = "".join(
            difflib.unified_diff(
                original_code.splitlines(keepends=True),
                fixed_code.splitlines(keepends=True),
                fromfile="a/app.py",
                tofile="b/app.py"
            )
        )

        patch = {
            "file_path": "app.py",
            "original_code": original_code,
            "fixed_code": fixed_code,
            "unified_diff": unified_diff
        }

        validation_result = {
            "valid": True,
            "original_hash": applier._hash(original_code),
            "fixed_hash": applier._hash(fixed_code)
        }

        print("\n========== PATCH APPLICATION ==========")

        # Test 1: Application without approval
        denied = applier.apply_patch(
            str(repository),
            patch,
            validation_result,
            approved=False
        )

        print("\nWithout approval:")
        print(denied)

        # Test 2: Application with approval
        result = applier.apply_patch(
            str(repository),
            patch,
            validation_result,
            approved=True
        )

        print("\nWith approval:")
        print(result)

        if result["success"]:

            print("\nUpdated source:")
            print(source_file.read_text(encoding="utf-8"))

            # Test 3: Rollback
            rollback_result = applier.rollback(
                repository_path=str(repository),
                target_path=str(source_file),
                backup_path=result["backup_path"],
                expected_current_hash=result["fixed_hash"]
            )

            print("\nRollback:")
            print(rollback_result)

            print("\nRestored source:")
            print(source_file.read_text(encoding="utf-8"))
