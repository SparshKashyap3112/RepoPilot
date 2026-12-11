import copy
import hashlib
import json
import uuid
from pathlib import PurePosixPath, PureWindowsPath


class ApprovalManager:
    """
    Manages explicit human approval for proposed code changes.

    This class does not modify repository files.
    It only validates, stores, approves, or rejects proposals.
    """

    MAX_FILES = 10
    MAX_PROPOSED_CHARACTERS = 100_000
    MAX_ADDED_LINES = 1_000

    BLOCKED_PATH_PARTS = {
        ".git",
        ".venv",
        "venv",
        "node_modules",
        "__pycache__",
    }

    BLOCKED_FILE_NAMES = {
        ".env",
        ".env.local",
        ".env.production",
        "id_rsa",
        "id_ed25519",
    }

    def __init__(self, allow_deletions=False):

        self.allow_deletions = allow_deletions

        # In-memory approval requests.
        self._approvals = {}

    def _fingerprint(self, proposal):

        serialized = json.dumps(
            proposal,
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False
        )

        return hashlib.sha256(
            serialized.encode("utf-8")
        ).hexdigest()

    def _validate_path(self, file_path):

        if not isinstance(file_path, str) or not file_path.strip():
            raise ValueError("Invalid or empty file path.")

        normalized = file_path.replace("\\", "/")

        windows_path = PureWindowsPath(file_path)
        posix_path = PurePosixPath(normalized)

        if (
            windows_path.is_absolute()
            or windows_path.drive
            or posix_path.is_absolute()
            or ".." in posix_path.parts
        ):
            raise ValueError("Absolute paths and path traversal are forbidden.")

        if any(
            part.lower() in self.BLOCKED_PATH_PARTS
            for part in posix_path.parts
        ):
            raise ValueError("Changes to protected directories are forbidden.")

        filename = posix_path.name.lower()

        if filename in self.BLOCKED_FILE_NAMES:
            raise ValueError("Changes to sensitive files are forbidden.")

        if filename.startswith(".env."):
            raise ValueError("Changes to environment files are forbidden.")

        return True

    def _validate_proposal(self, proposal):

        if not isinstance(proposal, dict):
            raise ValueError("Code proposal must be a dictionary.")

        if proposal.get("applied") is True:
            raise ValueError("This proposal has already been applied.")

        changes = proposal.get("changes")

        if not isinstance(changes, list) or not changes:
            raise ValueError("Proposal must contain at least one change.")

        if len(changes) > self.MAX_FILES:
            raise ValueError(
                f"Proposal exceeds the maximum of {self.MAX_FILES} files."
            )

        total_characters = 0
        total_added_lines = 0
        seen_paths = set()

        for change in changes:

            if not isinstance(change, dict):
                raise ValueError("Every proposed change must be a dictionary.")

            file_path = change.get("file_path")
            self._validate_path(file_path)

            normalized_path = file_path.replace("\\", "/").lower()

            if normalized_path in seen_paths:
                raise ValueError("Proposal contains duplicate file paths.")

            seen_paths.add(normalized_path)

            change_type = change.get("change_type")

            if change_type not in {"create", "modify", "delete"}:
                raise ValueError("Unsupported change type.")

            if change_type == "delete" and not self.allow_deletions:
                raise ValueError("File deletion is disabled by default.")

            proposed_code = change.get("proposed_code", "")

            if not isinstance(proposed_code, str):
                raise ValueError("Proposed code must be a string.")

            if change_type != "delete" and not proposed_code.strip():
                raise ValueError("Proposed code cannot be empty.")

            total_characters += len(proposed_code)

            total_added_lines += len(
                proposed_code.splitlines()
            )

        if total_characters > self.MAX_PROPOSED_CHARACTERS:
            raise ValueError("Proposal exceeds the maximum code size.")

        if total_added_lines > self.MAX_ADDED_LINES:
            raise ValueError("Proposal exceeds the maximum added-line limit.")

        return {
            "file_count": len(changes),
            "total_characters": total_characters,
            "total_added_lines": total_added_lines
        }

    def _validate_review(self, review):

        if not isinstance(review, dict):
            raise ValueError("A valid code review is required.")

        risk = str(
            review.get("overall_risk", "unknown")
        ).lower()

        recommendation = str(
            review.get("recommendation", "")
        ).lower()

        if risk in {"critical", "high"}:
            raise ValueError(
                f"Approval blocked: review risk is {risk}."
            )

        if recommendation == "changes_required":
            raise ValueError(
                "Approval blocked: reviewer requires changes."
            )

        return True

    def create_approval_request(
        self,
        task_id,
        proposal,
        review
    ):

        if not isinstance(task_id, str) or not task_id.strip():
            raise ValueError("A valid task ID is required.")

        # Validate both the code proposal and reviewer result.
        limits = self._validate_proposal(proposal)
        self._validate_review(review)

        approval_id = str(uuid.uuid4())

        proposal_snapshot = copy.deepcopy(proposal)
        review_snapshot = copy.deepcopy(review)

        fingerprint = self._fingerprint(proposal_snapshot)

        record = {
            "approval_id": approval_id,
            "task_id": task_id,
            "status": "pending",
            "proposal": proposal_snapshot,
            "review": review_snapshot,
            "fingerprint": fingerprint,
            "limits": limits,
            "decision": None
        }

        self._approvals[approval_id] = record

        return self._public_record(record)

    def approve(self, approval_id, proposal=None):

        record = self._get_record(approval_id)

        if record["status"] != "pending":
            raise ValueError(
                "Only pending approval requests can be approved."
            )

        # If the caller supplies the current proposal, verify it has
        # not changed since the approval request was created.
        if proposal is not None:

            current_fingerprint = self._fingerprint(proposal)

            if current_fingerprint != record["fingerprint"]:
                raise ValueError(
                    "Proposal changed after approval request creation."
                )

        record["status"] = "approved"
        record["decision"] = "approved"

        return self._public_record(record)

    def reject(self, approval_id, reason="Rejected by user"):

        record = self._get_record(approval_id)

        if record["status"] != "pending":
            raise ValueError(
                "Only pending approval requests can be rejected."
            )

        record["status"] = "rejected"
        record["decision"] = reason

        return self._public_record(record)

    def get_approval(self, approval_id):

        record = self._get_record(approval_id)

        return self._public_record(record)

    def get_approved_proposal(self, approval_id):

        record = self._get_record(approval_id)

        if record["status"] != "approved":
            raise ValueError(
                "Proposal has not received human approval."
            )

        # Return a copy so callers cannot mutate the stored proposal.
        return copy.deepcopy(record["proposal"])

    def _get_record(self, approval_id):

        if approval_id not in self._approvals:
            raise KeyError("Approval request not found.")

        return self._approvals[approval_id]

    def _public_record(self, record):

        return {
            "approval_id": record["approval_id"],
            "task_id": record["task_id"],
            "status": record["status"],
            "fingerprint": record["fingerprint"],
            "limits": copy.deepcopy(record["limits"]),
            "decision": record["decision"]
        }
