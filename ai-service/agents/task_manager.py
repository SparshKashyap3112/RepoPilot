from threading import RLock

from agents.agent_state import AgentState


class TaskManager:

    def __init__(self):

        self.tasks: dict[str, AgentState] = {}
        self.lock = RLock()

    def create_task(
        self,
        user_request: str,
        repository_id: str
    ) -> AgentState:

        if not user_request or not user_request.strip():
            raise ValueError("User request cannot be empty.")

        if not repository_id or not repository_id.strip():
            raise ValueError("Repository ID cannot be empty.")

        with self.lock:

            state = AgentState.create(
                user_request=user_request.strip(),
                repository_id=repository_id.strip()
            )

            self.tasks[state.task_id] = state

            return state

    def get_task(self, task_id: str):

        with self.lock:
            return self.tasks.get(task_id)

    def update_status(
        self,
        task_id: str,
        status: str
    ):

        allowed_statuses = {
            "pending",
            "running",
            "completed",
            "failed",
            "waiting_for_approval"
        }

        if status not in allowed_statuses:
            raise ValueError(
                f"Invalid task status: {status}"
            )

        with self.lock:

            state = self.tasks.get(task_id)

            if state is None:
                raise KeyError(
                    f"Task not found: {task_id}"
                )

            state.status = status
            state._update_timestamp()

            return state

    def list_tasks(self):

        with self.lock:

            return [
                state.to_dict()
                for state in self.tasks.values()
            ]

    def delete_task(self, task_id: str):

        with self.lock:

            if task_id not in self.tasks:
                return False

            del self.tasks[task_id]

            return True
