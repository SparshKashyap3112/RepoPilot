from typing import Any
import json

from agents.base_agent import BaseAgent
from agents.agent_state import AgentState
from chatbot.llm import LLM


class PlannerAgent(BaseAgent):

    def __init__(self, llm=None):

        super().__init__(
            name="PlannerAgent",
            llm=llm or LLM()
        )

    def run(self, state: AgentState) -> dict[str, Any]:

        user_request = state.user_request

        prompt = f"""
You are the Planning Agent of RepoPilot,
an autonomous software engineering assistant.

Your job is to convert software engineering requests
into structured, actionable execution plans.

USER REQUEST:
{user_request}

REPOSITORY ID:
{state.repository_id}

Create a plan containing:

1. task_summary
2. task_type
3. complexity (low, medium, high)
4. required_agents
5. steps
6. expected_outcome
7. risks

Available agents:
- ResearchAgent
- CodingAgent
- ReviewerAgent

Rules:
- Break complex tasks into small steps.
- Put repository research before code generation.
- Put code review after code generation.
- Always select only from ResearchAgent, CodingAgent, and ReviewerAgent.
- Never claim that an action has already been completed.
- Do not invent repository files or implementation details.
- Return valid JSON only.

Expected JSON structure:

{{
    "task_summary": "Short task description",
    "task_type": "bug_fix",
    "complexity": "medium",
    "required_agents": [
        "ResearchAgent",
        "CodingAgent",
        "ReviewerAgent"
    ],
    "steps": [
        {{
            "step": 1,
            "description": "Research relevant code",
            "agent": "ResearchAgent",
            "expected_result": "Relevant code context"
        }}
    ],
    "expected_outcome": "Expected result",
    "risks": []
}}
"""

        response = self.llm.generate_response(prompt)

        # Extract JSON safely (supports code fences or surrounding prose)
        response = response.strip()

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
            plan = json.loads(response)
        except json.JSONDecodeError as error:
            start_idx = response.find("{")
            end_idx = response.rfind("}")
            if start_idx != -1 and end_idx > start_idx:
                try:
                    plan = json.loads(response[start_idx : end_idx + 1])
                except json.JSONDecodeError:
                    raise ValueError(f"Planner returned invalid JSON: {error}")
            else:
                raise ValueError(f"Planner returned invalid JSON: {error}")

        required_fields = [
            "task_summary",
            "task_type",
            "complexity",
            "required_agents",
            "steps",
            "expected_outcome",
            "risks"
        ]

        for field in required_fields:

            if field not in plan:
                raise ValueError(
                    f"Planner response missing field: {field}"
                )

        if not isinstance(plan["steps"], list) or not plan["steps"]:
            raise ValueError("Planner must return at least one step.")

        if not isinstance(plan["required_agents"], list):
            raise ValueError("required_agents must be a list.")

        allowed_agents = {
            "ResearchAgent",
            "CodingAgent",
            "ReviewerAgent",
            "TestingAgent"
        }

        if not set(plan["required_agents"]).issubset(allowed_agents):
            raise ValueError("Planner returned an unknown agent.")

        # Store plan in shared agent state
        state.update_context(
            "execution_plan",
            plan
        )

        return {
            "plan": plan,
            "total_steps": len(plan["steps"]),
            "complexity": plan["complexity"]
        }


if __name__ == "__main__":

    state = AgentState.create(
        user_request=(
            "Fix the authentication bug and add "
            "validation for empty passwords."
        ),
        repository_id="test_repository"
    )

    agent = PlannerAgent()

    result = agent.execute(state)

    print("\n========== PLANNER AGENT ==========")
    print(json.dumps(result, indent=4))
