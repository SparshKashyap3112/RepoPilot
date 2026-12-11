import hashlib
import difflib
from pathlib import Path


class PatchValidator:

    def validate_patch(
        self,
        repository_path: str,
        patch: dict
    ) -> dict:

        errors = []

        # Validate required patch information
        required_fields = [
            "file_path",
            "original_code",
            "fixed_code",
            "unified_diff"
        ]

        for field in required_fields:
            if field not in patch:
                errors.append(f"Missing patch field: {field}")

        if errors:
            return self._result(False, errors)

        repository = Path(repository_path).resolve()

        if not repository.is_dir():
            return self._result(
                False,
                ["Repository directory does not exist."]
            )

        # Resolve target file safely
        try:
            target = (repository / patch["file_path"]).resolve()
            target.relative_to(repository)
        except (ValueError, OSError):
            return self._result(
                False,
                ["Invalid file path or path traversal detected."]
            )

        if not target.is_file():
            return self._result(
                False,
                ["Target file does not exist."]
            )

        # Read the current source file
        try:
            current_code = target.read_text(encoding="utf-8")
        except (OSError, UnicodeError) as error:
            return self._result(
                False,
                [f"Unable to read target file: {error}"]
            )

        original_code = patch["original_code"]
        fixed_code = patch["fixed_code"]

        if not isinstance(original_code, str) or not isinstance(fixed_code, str):
            return self._result(
                False,
                ["Original and fixed code must be strings."]
            )

        # Check whether source has changed
        if current_code != original_code:
            return self._result(
                False,
                ["Original file has changed. Regenerate the patch."]
            )

        # Reconstruct expected unified diff
        expected_diff = "".join(
            difflib.unified_diff(
                original_code.splitlines(keepends=True),
                fixed_code.splitlines(keepends=True),
                fromfile=f"a/{patch['file_path']}",
                tofile=f"b/{patch['file_path']}"
            )
        )

        if patch["unified_diff"] != expected_diff:
            return self._result(
                False,
                ["Unified diff does not match the proposed code."]
            )

        if original_code == fixed_code:
            return self._result(
                False,
                ["Patch contains no changes."]
            )

        return {
            "valid": True,
            "errors": [],
            "file_path": patch["file_path"],
            "target_path": str(target),
            "original_hash": self._hash(original_code),
            "fixed_hash": self._hash(fixed_code),
            "message": "Patch validation successful.",
            "requires_approval": True,
            "applied": False
        }

    def _hash(self, content: str) -> str:

        return hashlib.sha256(
            content.encode("utf-8")
        ).hexdigest()

    def _result(self, valid: bool, errors: list) -> dict:

        return {
            "valid": valid,
            "errors": errors,
            "requires_approval": False,
            "applied": False
        }


if __name__ == "__main__":

    import tempfile

    validator = PatchValidator()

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

        print("\n========== PATCH VALIDATION ==========")

        result = validator.validate_patch(
            str(repository),
            patch
        )

        print(result)

