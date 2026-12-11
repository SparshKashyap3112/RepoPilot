from typing import Any
from pathlib import PurePosixPath, PureWindowsPath
import json

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from chatbot.llm import LLM


class CodingAgent(BaseAgent):

    ALLOWED_CHANGE_TYPES = {
        "create",
        "modify",
        "delete"
    }

    MAX_CHANGES = 10

    def __init__(self, llm=None):

        super().__init__(
            name="CodingAgent",
            llm=llm or LLM()
        )

    def _parse_response(self, response: str) -> dict:

        response = response.strip()

        # Remove optional Markdown code fences.
        if response.startswith("```"):

            lines = response.splitlines()

            if lines:
                lines = lines[1:]

            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]

            response = "\n".join(lines).strip()

            if response.lower().startswith("json"):
                response = response[4:].strip()

        try:
            result = json.loads(response)
        except json.JSONDecodeError as error:
            start_idx = response.find("{")
            end_idx = response.rfind("}")
            if start_idx != -1 and end_idx > start_idx:
                try:
                    result = json.loads(response[start_idx : end_idx + 1])
                except json.JSONDecodeError:
                    raise ValueError(f"Coding Agent returned invalid JSON: {error}")
            else:
                raise ValueError(f"Coding Agent returned invalid JSON: {error}")

        if not isinstance(result, dict):
            raise ValueError("Coding Agent response must be a JSON object.")

        return result

    def _validate_file_path(self, file_path: str) -> bool:

        if not isinstance(file_path, str) or not file_path.strip():
            return False

        normalized = file_path.replace("\\", "/")

        posix_path = PurePosixPath(normalized)
        windows_path = PureWindowsPath(file_path)

        if posix_path.is_absolute() or windows_path.is_absolute():
            return False

        if windows_path.drive:
            return False

        if ".." in posix_path.parts:
            return False

        if not posix_path.parts:
            return False

        return True

    def _validate_changes(self, result: dict) -> list[dict]:

        changes = result.get("changes")

        if not isinstance(changes, list) or not changes:
            raise ValueError("Coding Agent must return at least one change.")

        if len(changes) > self.MAX_CHANGES:
            raise ValueError(
                f"Coding Agent cannot propose more than {self.MAX_CHANGES} changes."
            )

        validated_changes = []

        required_fields = [
            "file_path",
            "change_type",
            "explanation",
            "proposed_code"
        ]

        for index, change in enumerate(changes):

            if not isinstance(change, dict):
                raise ValueError(
                    f"Change at index {index} must be an object."
                )

            for field in required_fields:

                if field not in change:
                    raise ValueError(
                        f"Change at index {index} is missing: {field}"
                    )

            file_path = change["file_path"]

            if not self._validate_file_path(file_path):
                raise ValueError(
                    f"Invalid file path: {file_path}"
                )

            change_type = str(change["change_type"]).strip().lower()

            if change_type not in self.ALLOWED_CHANGE_TYPES:
                raise ValueError(
                    f"Unsupported change type: {change_type}"
                )

            if not isinstance(change["explanation"], str):
                raise ValueError("Change explanation must be a string.")

            if not isinstance(change["proposed_code"], str):
                raise ValueError("proposed_code must be a string.")

            if change_type != "delete" and not change["proposed_code"].strip():
                raise ValueError("proposed_code cannot be empty.")

            original_code = change.get("original_code", "")

            if not isinstance(original_code, str):
                raise ValueError("original_code must be a string.")

            validated_changes.append({
                "file_path": file_path,
                "change_type": change_type,
                "explanation": change["explanation"],
                "original_code": original_code,
                "proposed_code": change["proposed_code"]
            })

        return validated_changes

    def run(self, state: AgentState) -> dict[str, Any]:

        plan = state.context.get("execution_plan", {})

        research = state.context.get("research_results", {})

        if not plan:
            raise ValueError(
                "Execution plan missing. Run PlannerAgent first."
            )

        if not research:
            raise ValueError(
                "Research results missing. Run ResearchAgent first."
            )

        research_results = research.get("results", [])

        # Limit context size sent to the LLM to stay safely within Groq TPM token budgets.
        evidence = []
        total_evidence_chars = 0
        max_evidence_chars = 10000

        for item in research_results[:6]:

            metadata = item.get("metadata", {})
            raw_content = (item.get("content", "") or "")[:2500]
            if total_evidence_chars + len(raw_content) > max_evidence_chars and evidence:
                break

            evidence.append({
                "file_path": metadata.get("relative_path"),
                "start_line": metadata.get("start_line"),
                "end_line": metadata.get("end_line"),
                "content": raw_content
            })
            total_evidence_chars += len(raw_content)

        prompt = f"""
You are the Coding Agent of RepoPilot.

Your responsibility is to propose code changes based on:
1. The user's request.
2. The execution plan.
3. The repository evidence retrieved by the Research Agent.

USER REQUEST:
{state.user_request}

EXECUTION PLAN:
{json.dumps(plan, indent=2)}

REPOSITORY EVIDENCE:
{json.dumps(evidence, indent=2)}

Return a JSON object with this structure:

{{
    "summary": "Short summary of proposed implementation",
    "changes": [
        {{
            "file_path": "relative/path/to/file.py",
            "change_type": "modify",
            "explanation": "Why this change is needed",
            "original_code": "Exact existing code from repository evidence",
            "proposed_code": "Complete proposed replacement code"
        }}
    ]
}}

RULES:

- Use only repository file paths supported by the supplied evidence.
- Never invent existing code or pretend that a file was inspected.
- Prefer modifying existing files over creating new ones when appropriate.
- For a new file, use change_type "create".
- For deleting a file, use change_type "delete".
- For modify operations, include the exact existing code when available.
- Proposed code must be complete for the intended replacement.
- Do not include Markdown code fences.
- Do not include explanations outside the JSON.
- Do not execute commands.
- Do not modify repository files.
- Do not claim that changes have been applied.
- Return valid JSON only.
"""

        response = self.llm.generate_response(prompt)

        parsed_result = self._parse_response(response)

        if "summary" not in parsed_result:
            raise ValueError("Coding Agent response missing summary.")

        if not isinstance(parsed_result["summary"], str):
            raise ValueError("Coding Agent summary must be a string.")

        changes = self._validate_changes(parsed_result)

        proposal = {
            "summary": parsed_result["summary"],
            "total_changes": len(changes),
            "changes": changes,
            "status": "proposed",
            "applied": False
        }

        # Store proposal in shared state.
        state.update_context(
            "code_proposal",
            proposal
        )

        return proposal


if __name__ == "__main__":

    state = AgentState.create(
        user_request=(
            "Add empty password validation "
            "to the authentication implementation."
        ),
        repository_id="default"
    )

    # This standalone example requires existing plan and research data.
    state.update_context(
        "execution_plan",
        {
            "task_summary": "Add empty password validation",
            "steps": []
        }
    )

    state.update_context(
        "research_results",
        {
            "results": []
        }
    )

    agent = CodingAgent()

    result = agent.execute(state)

    print("\n========== CODING AGENT ==========")
    print(json.dumps(result, indent=4))
