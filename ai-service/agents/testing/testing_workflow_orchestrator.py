from pathlib import Path
from typing import Any, Optional

from agents.agent_state import AgentState
from agents.task_manager import TaskManager
from agents.testing.test_generation_agent import TestGenerationAgent
from agents.testing.test_execution_agent import TestExecutionAgent
from agents.testing.test_analysis_agent import TestAnalysisAgent
from agents.documentation.documentation_agent import DocumentationAgent
from chatbot.llm import LLM


class TestingWorkflowOrchestrator:
    """
    Coordinates intelligent test generation, sandboxed test execution,
    failure analysis, and documentation generation.
    """

    def __init__(
        self,
        repository_path: str = ".",
        llm: Optional[LLM] = None,
        task_manager: Optional[TaskManager] = None
    ):
        self.repository_path = Path(repository_path).resolve()
        self.llm = llm or LLM()
        self.task_manager = task_manager or TaskManager()

        self.test_generator = TestGenerationAgent(llm=self.llm, repository_path=str(self.repository_path))
        self.test_executor = TestExecutionAgent(repository_path=str(self.repository_path))
        self.test_analyzer = TestAnalysisAgent(llm=self.llm)
        self.doc_agent = DocumentationAgent(llm=self.llm, repository_path=str(self.repository_path))

    def run_test_workflow(
        self,
        user_request: str,
        repository_id: str = "default",
        target_file: Optional[str] = None,
        execute_existing: bool = True
    ) -> dict[str, Any]:
        state = self.task_manager.create_task(
            user_request=user_request,
            repository_id=repository_id
        )
        state.status = "running"
        state.add_log("TestingOrchestrator", "Starting Testing & Intelligence workflow.")

        # Phase A: Execute existing test suite
        execution_result = {}
        if execute_existing:
            state.add_log("TestingOrchestrator", "Dispatching TestExecutionAgent.")
            exec_res = self.test_executor.execute(state)
            execution_result = exec_res.get("result", {})

        # Phase B: Failure analysis if tests failed
        analysis_result = {}
        if execution_result and (not execution_result.get("passed", True) or execution_result.get("failed_tests", 0) > 0):
            state.add_log("TestingOrchestrator", "Dispatching TestAnalysisAgent for failures.")
            analysis_res = self.test_analyzer.execute(state)
            analysis_result = analysis_res.get("result", {})

        # Phase C: Generate targeted new tests if requested or file specified
        generation_result = {}
        if target_file or "generate" in user_request.lower():
            state.add_log("TestingOrchestrator", "Dispatching TestGenerationAgent.")
            # Set target file if provided
            if target_file:
                candidate = self.repository_path / target_file
                if candidate.exists() and candidate.is_file():
                    state.update_context("code_proposal", {
                        "changes": [{
                            "file_path": target_file,
                            "proposed_code": candidate.read_text(encoding="utf-8")
                        }]
                    })
            gen_res = self.test_generator.execute(state)
            generation_result = gen_res.get("result", {})

        state.status = "completed"
        state.add_log("TestingOrchestrator", "Testing workflow completed.")

        return {
            "success": True,
            "task_id": state.task_id,
            "status": state.status,
            "repository_id": repository_id,
            "test_execution": execution_result,
            "test_analysis": analysis_result,
            "test_generation": generation_result,
            "execution_log": state.execution_log,
            "errors": state.errors
        }

    def run_documentation_workflow(
        self,
        user_request: str,
        repository_id: str = "default",
        doc_type: str = "readme"
    ) -> dict[str, Any]:
        state = self.task_manager.create_task(
            user_request=user_request,
            repository_id=repository_id
        )
        state.status = "running"
        state.add_log("TestingOrchestrator", f"Starting Documentation workflow for type: {doc_type}.")

        doc_res = self.doc_agent.execute(state)
        result = doc_res.get("result", {})

        state.status = "completed"
        state.add_log("TestingOrchestrator", "Documentation workflow completed.")

        return {
            "success": True,
            "task_id": state.task_id,
            "status": state.status,
            "repository_id": repository_id,
            "documentation": result,
            "execution_log": state.execution_log,
            "errors": state.errors
        }

