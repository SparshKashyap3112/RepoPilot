import re
from pathlib import PurePosixPath


class ChangeAnalyzer:

    def analyze_diff(self, diff_text: str) -> dict:

        if not diff_text or not diff_text.strip():
            raise ValueError("Git diff cannot be empty.")

        files = []
        current_file = None
        old_line = None
        new_line = None

        for line in diff_text.splitlines():

            if line.startswith("diff --git "):

                if current_file:
                    files.append(current_file)

                current_file = {
                    "file_path": None,
                    "added_lines": [],
                    "deleted_lines": [],
                    "changes": []
                }

            elif line.startswith("+++ "):

                if current_file is None:
                    continue

                path = line[4:].strip()

                if path != "/dev/null":
                    current_file["file_path"] = self._safe_path(path)

            elif line.startswith("@@"):

                match = re.search(
                    r"\-(\d+)(?:,\d+)? \+(\d+)(?:,\d+)?",
                    line
                )

                if match:
                    old_line = int(match.group(1))
                    new_line = int(match.group(2))

            elif current_file is not None:

                if line.startswith("+") and not line.startswith("+++"):

                    current_file["added_lines"].append({
                        "line_number": new_line,
                        "content": line[1:]
                    })

                    current_file["changes"].append({
                        "type": "added",
                        "line_number": new_line,
                        "content": line[1:]
                    })

                    new_line += 1

                elif line.startswith("-") and not line.startswith("---"):

                    current_file["deleted_lines"].append({
                        "line_number": old_line,
                        "content": line[1:]
                    })

                    current_file["changes"].append({
                        "type": "deleted",
                        "line_number": old_line,
                        "content": line[1:]
                    })

                    old_line += 1

                elif line.startswith(" "):
                    old_line += 1
                    new_line += 1

        if current_file:
            files.append(current_file)

        files = [
            file for file in files
            if file["file_path"] is not None
        ]

        added_count = sum(
            len(file["added_lines"]) for file in files
        )

        deleted_count = sum(
            len(file["deleted_lines"]) for file in files
        )

        return {
            "files": files,
            "total_files": len(files),
            "total_added_lines": added_count,
            "total_deleted_lines": deleted_count
        }

    def analyze_code(self, file_path: str, code: str) -> dict:

        if not code or not code.strip():
            raise ValueError("Source code cannot be empty.")

        return {
            "file_path": self._safe_path(file_path),
            "code": code,
            "total_lines": len(code.splitlines())
        }

    def _safe_path(self, file_path: str) -> str:

        normalized = file_path.replace("\\", "/")

        if normalized.startswith("a/") or normalized.startswith("b/"):
            normalized = normalized[2:]

        path = PurePosixPath(normalized)

        if (
            path.is_absolute()
            or ".." in path.parts
            or re.match(r"^[A-Za-z]:", normalized)
        ):
            raise ValueError("Invalid file path.")

        return str(path)


if __name__ == "__main__":

    analyzer = ChangeAnalyzer()

    sample_diff = """\
diff --git a/app.py b/app.py
index 1234567..abcdefg 100644
--- a/app.py
+++ b/app.py
@@ -1,5 +1,6 @@
 def get_user(user_id):
-    query = "SELECT * FROM users WHERE id = " + user_id
+    query = "SELECT * FROM users WHERE id = ?"
+    return database.execute(query, (user_id,))
"""

    result = analyzer.analyze_diff(sample_diff)

    print("\n========== CODE REVIEW INPUT ==========")

    print("Files:", result["total_files"])
    print("Added lines:", result["total_added_lines"])
    print("Deleted lines:", result["total_deleted_lines"])

    for file in result["files"]:

        print("\nFile:", file["file_path"])

        for change in file["changes"]:
            print(change)
