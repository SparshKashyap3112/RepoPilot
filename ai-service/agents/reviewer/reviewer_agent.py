from typing import Any
from pathlib import PurePosixPath, PureWindowsPath
import difflib

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from code_review.review_engine import CodeReviewEngine


class ReviewerAgent(BaseAgent):

    def __init__(self, review_engine=None):

        super().__init__(name="ReviewerAgent")

        # Reuse the existing Phase 4 review engine.
        self.review_engine = review_engine or CodeReviewEngine()

    def _validate_file_path(self, file_path: str) -> bool:

        if not isinstance(file_path, str) or not file_path.strip():
            return False

        if "\n" in file_path or "\r" in file_path:
            return False

        normalized = file_path.replace("\\", "/")

        posix_path = PurePosixPath(normalized)
        windows_path = PureWindowsPath(file_path)

        if posix_path.is_absolute() or windows_path.is_absolute():
            return False

        if windows_path.drive or ".." in posix_path.parts:
            return False

        return bool(posix_path.parts)

    def _build_diff(self, changes: list[dict]) -> str:

        diff_parts = []

        for change in changes:

            file_path = change.get("file_path")

            if not self._validate_file_path(file_path):
                raise ValueError(
                    f"Invalid file path in code proposal: {file_path}"
                )

            change_type = change.get("change_type")

            if change_type not in {"create", "modify", "delete"}:
                raise ValueError(
                    f"Unsupported change type: {change_type}"
                )

            original_code = change.get("original_code", "")
            proposed_code = change.get("proposed_code", "")

            if not isinstance(original_code, str):
                raise ValueError("original_code must be a string.")

            if not isinstance(proposed_code, str):
                raise ValueError("proposed_code must be a string.")

            if change_type == "create" and original_code:
                raise ValueError(
                    "A create operation cannot contain original code."
                )

            if change_type == "delete" and proposed_code:
                raise ValueError(
                    "A delete operation cannot contain proposed code."
                )

            old_lines = original_code.splitlines()
            new_lines = proposed_code.splitlines()

            file_diff = list(
                difflib.unified_diff(
                    old_lines,
                    new_lines,
                    fromfile=f"a/{file_path}",
                    tofile=f"b/{file_path}",
                    lineterm="",
                    n=3
                )
            )

            if not file_diff:
                continue

            diff_parts.append(
                f"diff --git a/{file_path} b/{file_path}"
            )

            diff_parts.extend(file_diff)

        if not diff_parts:
            raise ValueError(
                "No actual code differences found in the proposal."
            )

        return "\n".join(diff_parts) + "\n"

    def _build_repository_context(self, state: AgentState) -> str:

        research = state.context.get("research_results", {})

        results = research.get("results", [])

        context_parts = []

        for item in results[:5]:

            metadata = item.get("metadata", {})

            file_path = metadata.get("relative_path", "Unknown file")

            content = item.get("content", "")

            context_parts.append(
                f"File: {file_path}\n"
                f"Relevant code:\n{content[:2000]}"
            )

        return "\n\n".join(context_parts)

    def _get_recommendation(self, review: dict) -> str:

        risk = review.get("overall_risk", "none").lower()

        findings = review.get("findings", [])

        if risk in {"critical", "high"}:
            return "changes_required"

        if any(
            finding.get("severity") in {"critical", "high"}
            for finding in findings
        ):
            return "changes_required"

        if risk in {"medium", "low"} or findings:
            return "human_review_required"

        if risk == "none" and not findings:
            return "ready_for_human_approval"

        return "human_review_required"

    def run(self, state: AgentState) -> dict[str, Any]:

        proposal = state.context.get("code_proposal")

        if not proposal:
            raise ValueError(
                "Code proposal missing. Run CodingAgent first."
            )

        if proposal.get("applied", False):
            raise ValueError(
                "ReviewerAgent only reviews unapplied proposals."
            )

        changes = proposal.get("changes")

        if not isinstance(changes, list) or not changes:
            raise ValueError(
                "Code proposal does not contain valid changes."
            )

        # Convert the Coding Agent proposal into a Git diff.
        diff_text = self._build_diff(changes)

        # Add repository evidence as review context.
        repository_context = self._build_repository_context(state)

        # Reuse the existing Phase 4 review engine.
        review = self.review_engine.review_diff(
            diff_text=diff_text,
            repository_context=repository_context
        )

        if not isinstance(review, dict):
            raise ValueError(
                "CodeReviewEngine returned an invalid review."
            )

        required_fields = [
            "review_summary",
            "overall_risk",
            "findings"
        ]

        for field in required_fields:

            if field not in review:
                raise ValueError(
                    f"Review result missing field: {field}"
                )

        if not isinstance(review["findings"], list):
            raise ValueError("Review findings must be a list.")

        recommendation = self._get_recommendation(review)

        result = {
            "review": review,
            "recommendation": recommendation,
            "reviewed_files": review.get(
                "files_reviewed",
                len(changes)
            ),
            "total_findings": len(review["findings"]),
            "status": "review_completed",
            "patch_applied": False
        }

        # Store review results in shared agent state.
        state.update_context(
            "code_review",
            result
        )

        return result


if __name__ == "__main__":

    import json

    state = AgentState.create(
        user_request="Add empty password validation",
        repository_id="default"
    )

    print(
        "ReviewerAgent requires a code_proposal in AgentState."
    )
    print(
        "Run PlannerAgent, ResearchAgent and CodingAgent first."
    )
