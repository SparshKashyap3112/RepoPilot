import json
import re
from typing import Any, Optional

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from chatbot.llm import LLM


class TestAnalysisAgent(BaseAgent):
    """
    Analyzes failed test executions, correlates stack traces with relevant
    source code, determines root causes, and recommends targeted fixes.
    """

    def __init__(self, llm: Optional[LLM] = None):
        super().__init__(name="TestAnalysisAgent", llm=llm or LLM())

    def analyze_failures(
        self,
        test_execution: dict[str, Any],
        source_context: str = ""
    ) -> dict[str, Any]:
        has_failures = not test_execution.get("passed", True) or (test_execution.get("failed_tests", 0) > 0)

        if not has_failures:
            return {
                "has_failures": False,
                "failures_analyzed": 0,
                "root_causes": [],
                "analysis_summary": "All tests passed successfully with zero failures.",
                "recommended_action": "Code changes verified. Ready for approval and deployment."
            }

        stdout = test_execution.get("stdout", "")
        stderr = test_execution.get("stderr", "")
        failures = test_execution.get("failures", [])
        command = test_execution.get("command", "")

        prompt = f"""
You are RepoPilot's expert Test Failure Analysis Agent.
Analyze the following test failure logs and identify the root cause and recommended remediation.

TEST COMMAND:
{command}

FAILING TESTS LIST:
{json.dumps(failures, indent=2)}

OUTPUT LOGS (STDOUT/STDERR):
{stdout[-2000:]}
{stderr[-2000:]}

SOURCE CONTEXT:
{source_context or 'Target repository source code under test'}

DIAGNOSIS INSTRUCTIONS:
1. Identify why each test failed (assertion error, null pointer, missing mock, logical error).
2. Point out the specific file and function where the defect resides.
3. Recommend a precise, minimal code fix.
4. Output valid JSON with this exact schema:
{{
    "has_failures": true,
    "failures_analyzed": {len(failures) or 1},
    "root_causes": [
        {{
            "test_name": "Name of failing test",
            "file": "path/to/affected_file.py",
            "likely_cause": "Detailed explanation of defect",
            "suggested_fix": "Code snippet or exact remediation instruction"
        }}
    ],
    "analysis_summary": "High-level summary of all test failures",
    "recommended_action": "Actionable next step (e.g. regenerate patch or update tests)"
}}
"""
        response = self.llm.generate_response(prompt)
        return self._parse_json_response(response, failures)

    def _parse_json_response(self, response: str, failures: list) -> dict[str, Any]:
        cleaned = response.strip()
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)

        try:
            data = json.loads(cleaned)
            if isinstance(data, dict) and "root_causes" in data:
                return data
        except Exception:
            pass

        # Fallback structured output
        return {
            "has_failures": True,
            "failures_analyzed": len(failures) or 1,
            "root_causes": [
                {
                    "test_name": f.get("test_name", "Unknown test") if isinstance(f, dict) else str(f),
                    "file": "source_code",
                    "likely_cause": cleaned[:300],
                    "suggested_fix": "Inspect the failure traceback and adjust logic accordingly."
                }
                for f in (failures or [{"test_name": "Failure"}])
            ],
            "analysis_summary": cleaned[:200],
            "recommended_action": "Review failure trace and update implementation."
        }

    def run(self, state: AgentState) -> dict[str, Any]:
        test_exec = state.context.get("test_execution") or {
            "passed": False,
            "failed_tests": 1,
            "stderr": "No previous test execution record found in state."
        }

        source_context = ""
        proposal = state.context.get("code_proposal")
        if isinstance(proposal, dict) and proposal.get("changes"):
            source_context = json.dumps(proposal["changes"][:2], indent=2)

        result = self.analyze_failures(test_exec, source_context=source_context)
        state.update_context("test_analysis", result)
        return result

