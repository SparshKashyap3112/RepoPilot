from abc import ABC, abstractmethod
import traceback
from typing import Any

from agents.agent_state import AgentState


class BaseAgent(ABC):

    def __init__(
        self,
        name: str,
        llm=None
    ):

        if not name or not name.strip():
            raise ValueError("Agent name cannot be empty.")

        self.name = name
        self.llm = llm

    @abstractmethod
    def run(self, state: AgentState) -> dict[str, Any]:
        """
        Each specialized agent implements its own logic here.
        """
        pass

    def execute(self, state: AgentState) -> dict[str, Any]:

        if not isinstance(state, AgentState):
            raise TypeError(
                "Agent execution requires an AgentState instance."
            )

        state.add_log(
            self.name,
            "Agent execution started.",
            status="running"
        )

        try:

            result = self.run(state)

            if not isinstance(result, dict):
                raise TypeError(
                    f"{self.name} must return a dictionary."
                )

            # Save the agent's output in shared context
            state.update_context(
                self.name,
                result
            )

            state.mark_completed(self.name)

            state.add_log(
                self.name,
                "Agent execution completed successfully."
            )

            return {
                "success": True,
                "agent": self.name,
                "result": result
            }

        except Exception as error:

            print(f"[{self.name}] Execution failed: {error}")
            traceback.print_exc()

            state.add_error(
                self.name,
                str(error)
            )

            return {
                "success": False,
                "agent": self.name,
                "error": str(error)
            }
