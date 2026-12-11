from typing import Optional
import traceback

from agents.agent_state import AgentState
from agents.base_agent import BaseAgent
from agents.agent_registry import AgentRegistry
from agents.task_manager import TaskManager

from agents.planner.planner_agent import PlannerAgent
from agents.research.research_agent import ResearchAgent
from agents.coding.coding_agent import CodingAgent
from agents.reviewer.reviewer_agent import ReviewerAgent

from agents.approval.approval_manager import ApprovalManager


class MultiAgentOrchestrator:

    EXECUTION_ORDER = [
        "ResearchAgent",
        "CodingAgent",
        "ReviewerAgent"
    ]

    def __init__(
        self,
        repository_path: str = "../",
        persist_directory: str = "data/chroma_db",
        registry: Optional[AgentRegistry] = None,
        task_manager: Optional[TaskManager] = None,
        planner=None,
        research=None,
        coding=None,
        reviewer=None,
        approval_manager=None
    ):

        self.registry = registry or AgentRegistry()
        self.task_manager = task_manager or TaskManager()

        self.planner = planner or PlannerAgent()

        self.research = research or ResearchAgent(
            repository_path=repository_path,
            persist_directory=persist_directory
        )

        self.coding = coding or CodingAgent()
        self.reviewer = reviewer or ReviewerAgent()

        self.approval_manager = (
            approval_manager or ApprovalManager()
        )

        # Supports both real agents and fake test agents.
        self.agents = {}

        self._register_agents()

    def _register_agents(self):

        agents = [
            self.planner,
            self.research,
            self.coding,
            self.reviewer
        ]

        for agent in agents:

            self.agents[agent.name] = agent

            # The registry accepts only BaseAgent instances.
            if isinstance(agent, BaseAgent):

                try:
                    self.registry.get(agent.name)

                except KeyError:
                    self.registry.register(agent)

    def _set_status(
        self,
        state: AgentState,
        status: str
    ):

        state.status = status

        self.task_manager.update_status(
            state.task_id,
            status
        )

    def _execute_agent(
        self,
        agent_name: str,
        state: AgentState
    ) -> dict:

        agent = self.agents.get(agent_name)

        if agent is None:

            try:
                agent = self.registry.get(agent_name)

            except KeyError:

                raise ValueError(
                    f"Agent not found: {agent_name}"
                )

        state.add_log(
            "Orchestrator",
            f"Dispatching {agent_name}"
        )

        result = agent.execute(state)

        if not isinstance(result, dict):

            raise RuntimeError(
                f"{agent_name} returned an invalid result."
            )

        if not result.get("success"):

            raise RuntimeError(
                f"{agent_name} failed: "
                f"{result.get('error', 'Unknown error')}"
            )

        state.add_log(
            "Orchestrator",
            f"Completed {agent_name}"
        )

        return result.get("result", {})

    def _validate_plan(self, plan: dict) -> list:

        if not isinstance(plan, dict):

            raise ValueError(
                "Planner returned an invalid plan."
            )

        required_agents = plan.get("required_agents")

        if not isinstance(required_agents, list):

            raise ValueError(
                "Execution plan must contain required_agents."
            )

        supported_agents = set(self.EXECUTION_ORDER)

        unsupported = [
            name
            for name in required_agents
            if name not in supported_agents
        ]

        if unsupported:

            raise ValueError(
                "Unsupported agents requested by planner: "
                + ", ".join(unsupported)
            )

        # Enforce dependency order.
        selected_agents = [
            name
            for name in self.EXECUTION_ORDER
            if name in required_agents
        ]

        if (
            "CodingAgent" in selected_agents
            and "ResearchAgent" not in selected_agents
        ):

            raise ValueError(
                "CodingAgent requires ResearchAgent."
            )

        if (
            "ReviewerAgent" in selected_agents
            and "CodingAgent" not in selected_agents
        ):

            raise ValueError(
                "ReviewerAgent requires CodingAgent."
            )

        return selected_agents

    def _create_approval_request(
        self,
        state: AgentState,
        code_proposal: dict,
        code_review: dict
    ) -> dict:

        approval_request = (
            self.approval_manager.create_approval_request(
                task_id=state.task_id,
                proposal=code_proposal,
                review=code_review
            )
        )

        state.update_context(
            "approval_request",
            approval_request
        )

        state.update_context(
            "approval_id",
            approval_request["approval_id"]
        )

        state.add_log(
            "Orchestrator",
            "Human approval request created. Waiting for user decision."
        )

        return approval_request

    def run(
        self,
        user_request: str,
        repository_id: str = "default"
    ) -> dict:

        state = self.task_manager.create_task(
            user_request=user_request,
            repository_id=repository_id
        )

        approval_request = None

        try:

            self._set_status(
                state,
                "running"
            )

            state.add_log(
                "Orchestrator",
                "Multi-agent workflow started."
            )

            # STEP 1: Planner Agent
            planner_result = self._execute_agent(
                "PlannerAgent",
                state
            )

            plan = state.context.get(
                "execution_plan"
            )

            if not plan:
                plan = planner_result

            selected_agents = self._validate_plan(
                plan
            )

            state.add_log(
                "Orchestrator",
                f"Execution plan accepted: {selected_agents}"
            )

            # STEP 2: Execute agents in dependency order.
            for agent_name in selected_agents:

                self._execute_agent(
                    agent_name,
                    state
                )

            # STEP 3: Collect outputs.
            code_proposal = state.context.get(
                "code_proposal"
            )

            code_review = state.context.get(
                "code_review"
            )

            # STEP 4: Create explicit human approval request.
            if code_proposal and code_review:

                approval_request = (
                    self._create_approval_request(
                        state,
                        code_proposal,
                        code_review
                    )
                )

                final_status = "waiting_for_approval"

            else:

                final_status = "completed"

            self._set_status(
                state,
                final_status
            )

            state.add_log(
                "Orchestrator",
                "Multi-agent workflow finished."
            )

            return {
                "success": True,
                "task_id": state.task_id,
                "status": state.status,
                "execution_plan": state.context.get(
                    "execution_plan"
                ),
                "code_proposal": code_proposal,
                "code_review": code_review,
                "approval_request": approval_request,
                "approval_id": (
                    approval_request["approval_id"]
                    if approval_request else None
                ),
                "completed_agents": state.completed_agents,
                "execution_log": state.execution_log,
                "errors": state.errors
            }

        except Exception as error:

            print(f"[MultiAgentOrchestrator] Workflow failed: {error}")
            traceback.print_exc()

            state.add_error(
                "Orchestrator",
                str(error)
            )

            self._set_status(
                state,
                "failed"
            )

            state.add_log(
                "Orchestrator",
                "Multi-agent workflow stopped because an agent failed."
            )

            return {
                "success": False,
                "task_id": state.task_id,
                "status": state.status,
                "approval_request": approval_request,
                "approval_id": (
                    approval_request["approval_id"]
                    if approval_request else None
                ),
                "completed_agents": state.completed_agents,
                "execution_log": state.execution_log,
                "errors": state.errors
            }


if __name__ == "__main__":

    orchestrator = MultiAgentOrchestrator()

    result = orchestrator.run(
        user_request=(
            "Add input validation to the login function "
            "and handle empty passwords safely."
        ),
        repository_id="default"
    )

    print("\n========== REPOPILOT AGENT WORKFLOW ==========\n")

    print("Success:", result["success"])
    print("Task ID:", result["task_id"])
    print("Status:", result["status"])

    print("\nCompleted agents:")

    for agent in result["completed_agents"]:
        print("-", agent)

    if result["success"]:

        print("\nCode proposal generated.")
        print("Review:", result.get("code_review"))
        print("Approval ID:", result.get("approval_id"))
        print("\nNo files have been modified automatically.")

    else:

        print("\nWorkflow errors:")

        for error in result["errors"]:
            print("-", error)
