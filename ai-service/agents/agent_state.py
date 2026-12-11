from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any
import uuid


@dataclass
class AgentState:

    task_id: str
    user_request: str
    repository_id: str

    # Shared information between agents
    context: dict[str, Any] = field(default_factory=dict)

    # Tracks which agents have completed execution
    completed_agents: list[str] = field(default_factory=list)

    # Stores execution history
    execution_log: list[dict[str, Any]] = field(default_factory=list)

    # Stores errors encountered during execution
    errors: list[str] = field(default_factory=list)

    status: str = "pending"

    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    updated_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    @classmethod
    def create(
        cls,
        user_request: str,
        repository_id: str
    ):
        return cls(
            task_id=str(uuid.uuid4()),
            user_request=user_request,
            repository_id=repository_id
        )

    def update_context(self, key: str, value: Any):

        self.context[key] = value
        self._update_timestamp()

    def add_log(
        self,
        agent_name: str,
        message: str,
        status: str = "completed"
    ):

        self.execution_log.append({
            "agent": agent_name,
            "message": message,
            "status": status,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })

        self._update_timestamp()

    def mark_completed(self, agent_name: str):

        if agent_name not in self.completed_agents:
            self.completed_agents.append(agent_name)

        self._update_timestamp()

    def add_error(self, agent_name: str, error: str):

        self.errors.append(
            f"{agent_name}: {error}"
        )

        self.add_log(
            agent_name,
            str(error),
            status="failed"
        )

    def _update_timestamp(self):

        self.updated_at = datetime.now(timezone.utc).isoformat()

    def to_dict(self):

        return {
            "task_id": self.task_id,
            "user_request": self.user_request,
            "repository_id": self.repository_id,
            "context": self.context,
            "completed_agents": self.completed_agents,
            "execution_log": self.execution_log,
            "errors": self.errors,
            "status": self.status,
            "created_at": self.created_at,
            "updated_at": self.updated_at
        }
