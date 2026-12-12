import json
import os
import re
import shutil
import threading
import traceback
from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field

from chatbot.codebase_chatbot import CodebaseChatbot
from ingestion.pipeline import process_repository
from storage.vector_store import CodeVectorStore

# Initialize FastAPI app
app = FastAPI(
    title="RepoPilot AI Service",
    description="Repository-Specific AI Code Intelligence & RAG Service",
    version="2.0.0"
)

# In-memory registry of repository chatbots and indexing locks
chatbots: dict[str, CodebaseChatbot] = {}
indexing_locks: dict[str, threading.Lock] = {}
indexing_status_cache: dict[str, dict] = {}
global_lock = threading.Lock()


def get_repo_lock(repository_id: str) -> threading.Lock:
    with global_lock:
        if repository_id not in indexing_locks:
            indexing_locks[repository_id] = threading.Lock()
        return indexing_locks[repository_id]


def _validate_safe_repo_id(repository_id: str) -> str:
    cleaned_id = (repository_id or "").strip()
    if not cleaned_id or not re.fullmatch(r"[A-Za-z0-9_-]{1,120}", cleaned_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid repository ID format."
        )
    return cleaned_id


def resolve_repository_source(repository_id: str) -> Path:
    """
    Locates the source directory for a given repository ID in backend/storage/repositories.
    """
    cleaned_id = _validate_safe_repo_id(repository_id)

    base_candidates = [
        Path(__file__).parent.parent / "backend" / "storage" / "repositories",
        Path("storage/repositories"),
        Path("../backend/storage/repositories"),
        Path("../../backend/storage/repositories")
    ]

    custom_storage = os.getenv("STORAGE_PATH")
    if custom_storage:
        base_candidates.insert(0, Path(custom_storage) / "repositories")

    candidate_ids = [cleaned_id]
    if cleaned_id.startswith("repo_"):
        candidate_ids.append(cleaned_id[5:])
    else:
        candidate_ids.append(f"repo_{cleaned_id}")

    for base in base_candidates:
        if not base.exists():
            continue
        for cid in candidate_ids:
            source_dir = base / cid / "source"
            if source_dir.exists() and source_dir.is_dir():
                resolved_source = source_dir.resolve()
                resolved_source.relative_to(base.resolve())
                return resolved_source

    raise HTTPException(
        status_code=404,
        detail=f"Source directory for repository ID '{repository_id}' was not found in storage."
    )


def _get_ai_data_base_dir() -> Path:
    custom_ai_data = os.getenv("AI_DATA_PATH")
    if custom_ai_data:
        return Path(custom_ai_data)
    return Path(__file__).parent / "data"


def get_repository_data_dir(repository_id: str) -> Path:
    """
    Returns the repository's dedicated ChromaDB vector store directory.
    Format: <AI_DATA_PATH or ai-service/data>/repositories/<repositoryId>/
    """
    cleaned_id = _validate_safe_repo_id(repository_id)
    data_dir = _get_ai_data_base_dir() / "repositories" / cleaned_id
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir.resolve()


def _save_index_state(repository_id: str, state: dict) -> None:
    """Persists indexing status to disk so it survives AI service restarts."""
    try:
        data_dir = get_repository_data_dir(repository_id)
        state_file = data_dir / ".index_state.json"
        state_file.write_text(json.dumps(state, indent=2), encoding="utf-8")
    except Exception as error:
        print(f"[IndexState] Warning saving index state for {repository_id}: {error}")


def _load_index_state(repository_id: str) -> dict | None:
    try:
        cleaned_id = _validate_safe_repo_id(repository_id)
        state_file = _get_ai_data_base_dir() / "repositories" / cleaned_id / ".index_state.json"
        if state_file.exists():
            return json.loads(state_file.read_text(encoding="utf-8"))
    except Exception:
        pass
    return None


def check_is_indexed(repository_id: str) -> tuple[bool, int]:
    """
    Checks if ChromaDB contains stored vectors for the specified repository.
    """
    cleaned_id = _validate_safe_repo_id(repository_id)
    data_dir = _get_ai_data_base_dir() / "repositories" / cleaned_id
    if not data_dir.exists():
        return False, 0

    try:
        store = CodeVectorStore(
            persist_directory=str(data_dir),
            collection_name=f"repo_{cleaned_id}"
        )
        count = store.get_count()
        return count > 0, count
    except Exception as error:
        print(f"[Check-Index] Warning while inspecting index for {repository_id}: {error}")
        return False, 0


# ==========================================
# REQUEST / RESPONSE MODELS
# ==========================================

class IndexRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    force: bool = False

    class Config:
        populate_by_name = True


class ChatRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    question: str

    class Config:
        populate_by_name = True


class ClearRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")

    class Config:
        populate_by_name = True


# ==========================================
# API ENDPOINTS
# ==========================================

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "RepoPilot AI Service",
        "version": "2.0.0"
    }


@app.get("/index-status/{repository_id}")
def get_index_status(repository_id: str):
    """
    Returns the current indexing status and file/chunk counts for a repository.
    """
    cleaned_id = _validate_safe_repo_id(repository_id)
    cached = indexing_status_cache.get(cleaned_id) or _load_index_state(cleaned_id)
    if cached and cached.get("status") == "indexing":
        return cached

    is_indexed, count = check_is_indexed(cleaned_id)

    if is_indexed:
        file_count = (cached or {}).get("file_count", 0)
        if not file_count:
            try:
                data_dir = _get_ai_data_base_dir() / "repositories" / cleaned_id
                store = CodeVectorStore(
                    persist_directory=str(data_dir),
                    collection_name=f"repo_{cleaned_id}"
                )
                meta_res = store.collection.get(include=["metadatas"])
                unique_files = {
                    m.get("relative_path") or m.get("file_path")
                    for m in (meta_res.get("metadatas") or [])
                    if isinstance(m, dict) and (m.get("relative_path") or m.get("file_path"))
                }
                file_count = len(unique_files)
            except Exception:
                file_count = 0

        state = {
            "status": "indexed",
            "repository_id": cleaned_id,
            "file_count": file_count,
            "chunk_count": count,
            "last_indexed_at": (cached or {}).get("last_indexed_at"),
            "error": None
        }
        indexing_status_cache[cleaned_id] = state
        return state

    if cached:
        return cached

    return {
        "status": "not_indexed",
        "repository_id": cleaned_id,
        "file_count": 0,
        "chunk_count": 0,
        "last_indexed_at": None,
        "error": None
    }


@app.post("/index")
def index_repository(request: IndexRequest):
    """
    Indexes or re-indexes the source code of a specified repository.
    """
    repo_id = request.repository_id
    lock = get_repo_lock(repo_id)

    # Prevent concurrent duplicate indexing
    if not lock.acquire(blocking=False):
        return {
            "status": "indexing",
            "repository_id": repo_id,
            "message": "Indexing is already in progress for this repository."
        }

    try:
        source_dir = resolve_repository_source(repo_id)
        data_dir = get_repository_data_dir(repo_id)

        indexing_status_cache[repo_id] = {
            "status": "indexing",
            "repository_id": repo_id,
            "file_count": 0,
            "chunk_count": 0,
            "last_indexed_at": None,
            "error": None
        }
        _save_index_state(repo_id, indexing_status_cache[repo_id])

        print(f"\n[AI-API] Starting indexing for repository: {repo_id}")
        print(f"Source: {source_dir} | Vector Store: {data_dir}")

        result = process_repository(
            repository_path=str(source_dir),
            persist_directory=str(data_dir),
            collection_name=f"repo_{repo_id}",
            reset=request.force
        )

        # Invalidate existing cached chatbot & agent instances so they reload fresh vectors
        if repo_id in chatbots:
            del chatbots[repo_id]
        with global_lock:
            if repo_id in agent_services:
                del agent_services[repo_id]

        status_info = {
            "status": "indexed",
            "repository_id": repo_id,
            "file_count": result["file_count"],
            "chunk_count": result["chunk_count"],
            "last_indexed_at": datetime.now(timezone.utc).isoformat(),
            "error": None
        }
        indexing_status_cache[repo_id] = status_info
        _save_index_state(repo_id, status_info)

        return status_info

    except Exception as error:
        print(f"[AI-API] Error indexing repository {repo_id}: {error}")
        status_info = {
            "status": "failed",
            "repository_id": repo_id,
            "file_count": 0,
            "chunk_count": 0,
            "last_indexed_at": None,
            "error": str(error)
        }
        indexing_status_cache[repo_id] = status_info
        _save_index_state(repo_id, status_info)
        raise HTTPException(status_code=500, detail=str(error))

    finally:
        lock.release()


@app.post("/chat")
def chat(request: ChatRequest):
    """
    Asks a question to the repository-specific chatbot.
    Automatically indexes the repository if not yet indexed.
    """
    repo_id = request.repository_id
    question = request.question.strip()

    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    source_dir = resolve_repository_source(repo_id)
    data_dir = get_repository_data_dir(repo_id)

    # Auto-index if repository has not been indexed yet
    is_indexed, count = check_is_indexed(repo_id)
    if not is_indexed or count == 0:
        print(f"[AI-API] Repository {repo_id} not indexed. Performing automatic initial indexing...")
        lock = get_repo_lock(repo_id)
        with lock:
            # Re-check inside lock
            is_indexed, count = check_is_indexed(repo_id)
            if not is_indexed or count == 0:
                result = process_repository(
                    repository_path=str(source_dir),
                    persist_directory=str(data_dir),
                    collection_name=f"repo_{repo_id}",
                    reset=False
                )
                indexing_status_cache[repo_id] = {
                    "status": "indexed",
                    "repository_id": repo_id,
                    "file_count": result["file_count"],
                    "chunk_count": result["chunk_count"],
                    "last_indexed_at": datetime.now(timezone.utc).isoformat(),
                    "error": None
                }
                _save_index_state(repo_id, indexing_status_cache[repo_id])

    # Retrieve or create repository-specific chatbot instance
    if repo_id not in chatbots:
        chatbots[repo_id] = CodebaseChatbot(
            repository_id=repo_id,
            repository_path=str(source_dir),
            persist_directory=str(data_dir)
        )

    chatbot = chatbots[repo_id]

    try:
        response_data = chatbot.ask(question)

        return {
            "status": "success",
            "repositoryId": repo_id,
            "question": question,
            "answer": response_data["answer"],
            "sources": response_data["sources"]
        }

    except Exception as error:
        print(f"[AI-API] Chat error for repo {repo_id}: {error}")
        raise HTTPException(
            status_code=500,
            detail=f"Error generating answer: {str(error)}"
        )


@app.post("/clear")
def clear_chat(request: ClearRequest):
    """
    Clears the conversation history for a specific repository.
    """
    repo_id = request.repository_id
    if repo_id in chatbots:
        chatbots[repo_id].clear_history()

    return {
        "status": "success",
        "repositoryId": repo_id,
        "message": f"Conversation history for repository '{repo_id}' cleared successfully."
    }


@app.delete("/repositories/{repository_id}")
def delete_repository_index(repository_id: str):
    """
    Cleans up the vector store, chatbot cache, and agent services when a repository is deleted.
    """
    cleaned_id = _validate_safe_repo_id(repository_id)

    if cleaned_id in chatbots:
        del chatbots[cleaned_id]

    if cleaned_id in indexing_status_cache:
        del indexing_status_cache[cleaned_id]

    with global_lock:
        if cleaned_id in agent_services:
            del agent_services[cleaned_id]

    data_dir = _get_ai_data_base_dir() / "repositories" / cleaned_id
    if data_dir.exists():
        try:
            # Wipe ChromaDB collection records
            store = CodeVectorStore(
                persist_directory=str(data_dir),
                collection_name=f"repo_{cleaned_id}"
            )
            store.reset()
        except Exception as error:
            print(f"[AI-API] Collection reset notice: {error}")

        try:
            shutil.rmtree(data_dir)
            print(f"[AI-API] Removed vector store directory for {cleaned_id}")
        except Exception as error:
            print(f"[AI-API] Notice removing data dir for {cleaned_id}: {error}")

    return {
        "status": "success",
        "repositoryId": cleaned_id,
        "message": f"Repository {cleaned_id} AI index and memory cleaned up."
    }


# ==========================================
# CODE REVIEW REQUEST MODELS
# ==========================================

class CodeReviewRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    diff: str
    repository_context: str = ""

    class Config:
        populate_by_name = True


class ReviewScoreRequest(BaseModel):
    review: dict


class PatchGenerateRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    finding: dict

    class Config:
        populate_by_name = True


class PatchValidateRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    patch: dict

    class Config:
        populate_by_name = True


class PatchApplyRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    patch: dict
    validation_result: dict = Field(..., alias="validationResult")
    approved: bool = False

    class Config:
        populate_by_name = True


class PatchRollbackRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    file_path: str = Field(..., alias="filePath")
    backup_path: str = Field(..., alias="backupPath")
    expected_current_hash: str = Field(..., alias="expectedCurrentHash")

    class Config:
        populate_by_name = True


# ==========================================
# CODE REVIEW API HELPERS
# ==========================================

def resolve_review_target(repository_id: str, file_path: str) -> Path:
    """
    Safely resolves a source file inside the selected repository.
    Prevents absolute paths and path traversal.
    """

    source_dir = resolve_repository_source(repository_id)

    normalized_path = file_path.replace("\\", "/")
    relative_path = Path(normalized_path)

    if relative_path.is_absolute() or ".." in relative_path.parts:
        raise HTTPException(
            status_code=400,
            detail="Invalid file path or path traversal detected."
        )

    try:
        target = (source_dir / relative_path).resolve()
        target.relative_to(source_dir.resolve())
        if not target.is_file() and len(relative_path.parts) > 1 and relative_path.parts[0] == "source":
            alt_target = (source_dir / Path(*relative_path.parts[1:])).resolve()
            alt_target.relative_to(source_dir.resolve())
            if alt_target.is_file():
                target = alt_target

    except (ValueError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Invalid file path or path traversal detected."
        )

    if not target.is_file():
        raise HTTPException(
            status_code=404,
            detail="Target source file was not found."
        )

    return target


# ==========================================
# CODE REVIEW ENDPOINTS
# ==========================================

@app.post("/review")
def review_repository_changes(request: CodeReviewRequest):
    """
    Reviews submitted Git diff using the AI Code Review Engine.
    """

    try:
        from code_review.review_engine import CodeReviewEngine
        from code_review.review_scorer import ReviewScorer

        # Verify repository exists
        resolve_repository_source(request.repository_id)

        engine = CodeReviewEngine()

        review = engine.review_diff(
            diff_text=request.diff,
            repository_context=request.repository_context
        )

        # Automatically prioritize findings
        scorer = ReviewScorer()
        scored_review = scorer.score_review(review)

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "review": scored_review
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        print(f"[CodeReview] Review failed: {error}")

        raise HTTPException(
            status_code=500,
            detail=f"Code review failed: {str(error)}"
        )


@app.post("/review/score")
def score_code_review(request: ReviewScoreRequest):
    """
    Scores and prioritizes existing review findings.
    """

    try:
        from code_review.review_scorer import ReviewScorer

        scorer = ReviewScorer()
        result = scorer.score_review(request.review)

        return {
            "status": "success",
            "result": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


@app.post("/review/patch")
def generate_code_patch(request: PatchGenerateRequest):
    """
    Generates a proposed fix for a specific finding.
    Does not modify the original source file.
    """

    try:
        from code_review.patch_generator import PatchGenerator

        finding = request.finding
        file_path = finding.get("file_path")

        if not file_path:
            raise HTTPException(
                status_code=400,
                detail="Finding must contain a file_path."
            )

        target = resolve_review_target(
            request.repository_id,
            file_path
        )

        original_code = target.read_text(encoding="utf-8")

        generator = PatchGenerator()

        result = generator.generate_patch(
            file_path=file_path,
            original_code=original_code,
            finding=finding
        )

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "patch": result
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        print(f"[CodeReview] Patch generation failed: {error}")

        raise HTTPException(
            status_code=500,
            detail=f"Patch generation failed: {str(error)}"
        )


@app.post("/review/validate")
def validate_code_patch(request: PatchValidateRequest):
    """
    Validates a proposed patch against the actual repository source.
    """

    try:
        from code_review.patch_validator import PatchValidator

        patch = request.patch

        if not patch.get("file_path"):
            raise HTTPException(
                status_code=400,
                detail="Patch file_path is required."
            )

        source_dir = resolve_repository_source(
            request.repository_id
        )

        validator = PatchValidator()

        result = validator.validate_patch(
            str(source_dir),
            patch
        )

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "validation": result
        }

    except HTTPException:
        raise

    except Exception as error:
        print(f"[CodeReview] Patch validation failed: {error}")

        raise HTTPException(
            status_code=500,
            detail=f"Patch validation failed: {str(error)}"
        )


@app.post("/review/apply")
def apply_code_patch(request: PatchApplyRequest):
    """
    Applies a validated patch only after explicit approval.
    """

    if request.approved is not True:
        raise HTTPException(
            status_code=403,
            detail="Explicit approval is required to apply this patch."
        )

    try:
        from code_review.patch_applier import PatchApplier

        source_dir = resolve_repository_source(
            request.repository_id
        )

        applier = PatchApplier()

        result = applier.apply_patch(
            repository_path=str(source_dir),
            patch=request.patch,
            validation_result=request.validation_result,
            approved=request.approved
        )

        if not result["success"]:
            raise HTTPException(
                status_code=400,
                detail=result["message"]
            )

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "result": result
        }

    except HTTPException:
        raise

    except Exception as error:
        print(f"[CodeReview] Patch application failed: {error}")

        raise HTTPException(
            status_code=500,
            detail=f"Patch application failed: {str(error)}"
        )


@app.post("/review/rollback")
def rollback_code_patch(request: PatchRollbackRequest):
    """
    Restores the original source from a verified backup.
    """

    try:
        from code_review.patch_applier import PatchApplier

        source_dir = resolve_repository_source(
            request.repository_id
        )

        target = resolve_review_target(
            request.repository_id,
            request.file_path
        )

        applier = PatchApplier()

        result = applier.rollback(
            repository_path=str(source_dir),
            target_path=str(target),
            backup_path=request.backup_path,
            expected_current_hash=request.expected_current_hash
        )

        if not result["success"]:
            raise HTTPException(
                status_code=400,
                detail=result["message"]
            )

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "result": result
        }

    except HTTPException:
        raise

    except Exception as error:
        print(f"[CodeReview] Rollback failed: {error}")

        raise HTTPException(
            status_code=500,
            detail=f"Rollback failed: {str(error)}"
        )


# ==========================================
# AGENTIC AI API — PHASE 5
# ==========================================

import re

from agents.orchestrator.multi_agent_orchestrator import (
    MultiAgentOrchestrator
)

from agents.approval.approval_manager import ApprovalManager

from agents.approval.approval_workflow import (
    ApprovalWorkflow
)


# One service bundle per repository.
# This ensures the orchestrator and approval workflow
# share the same ApprovalManager instance.

agent_services: dict[str, dict] = {}


class AgentRunRequest(BaseModel):

    repository_id: str = Field(..., alias="repositoryId")
    user_request: str = Field(..., alias="userRequest")

    class Config:
        populate_by_name = True


class AgentRejectRequest(BaseModel):

    reason: str = "Rejected by user"


def validate_agent_repository_id(repository_id: str):

    if not re.fullmatch(
        r"[A-Za-z0-9_-]{1,100}",
        repository_id
    ):

        raise HTTPException(
            status_code=400,
            detail="Invalid repository ID."
        )


def get_agent_services(repository_id: str):

    validate_agent_repository_id(repository_id)

    # Reuse existing services for this repository.
    with global_lock:

        if repository_id in agent_services:
            return agent_services[repository_id]

        try:

            source_dir = resolve_repository_source(
                repository_id
            )

            data_dir = get_repository_data_dir(
                repository_id
            )

            # Shared approval manager.
            approval_manager = ApprovalManager()

            # Multi-agent orchestrator.
            orchestrator = MultiAgentOrchestrator(
                repository_path=str(source_dir),
                persist_directory=str(data_dir),
                approval_manager=approval_manager
            )

            # Approval workflow uses the SAME manager.
            approval_workflow = ApprovalWorkflow(
                repository_path=str(source_dir),
                approval_manager=approval_manager
            )

            services = {
                "repository_path": str(source_dir),
                "persist_directory": str(data_dir),
                "approval_manager": approval_manager,
                "orchestrator": orchestrator,
                "approval_workflow": approval_workflow
            }

            agent_services[repository_id] = services

            return services

        except HTTPException:
            raise

        except Exception as error:

            print(
                f"[AgentAPI] Service initialization failed: {error}"
            )

            raise HTTPException(
                status_code=500,
                detail="Could not initialize Agentic AI services."
            )


# ==========================================
# RUN MULTI-AGENT WORKFLOW
# ==========================================

def _sanitize_agent_error_text(raw: str) -> str:
    """Redacts API key tokens or local env secrets from error strings sent to clients."""
    text = str(raw or "").strip()
    text = re.sub(r"\b(gsk_|sk-proj-|sk-|hf_)[A-Za-z0-9_-]+", "[REDACTED_KEY]", text)
    return text


@app.post("/agents/run")
def run_agent_workflow(request: AgentRunRequest):

    repository_id = request.repository_id
    user_request = request.user_request.strip()

    if not user_request:

        raise HTTPException(
            status_code=400,
            detail="User request cannot be empty."
        )

    if len(user_request) > 10000:

        raise HTTPException(
            status_code=400,
            detail="User request exceeds the 10000-character limit."
        )

    services = get_agent_services(repository_id)

    try:

        result = services["orchestrator"].run(
            user_request=user_request,
            repository_id=repository_id
        )

        if not result.get("success"):
            errors = [
                _sanitize_agent_error_text(e)
                for e in (result.get("errors") or [])
                if e
            ]
            latest_error = errors[-1] if errors else "Unknown orchestrator error."
            summary_msg = f"Agent workflow failed: {latest_error}"
            print(f"[AgentAPI] Workflow failed for {repository_id}: {errors}")

            raise HTTPException(
                status_code=422,
                detail={
                    "message": summary_msg,
                    "errors": errors,
                    "result": result
                }
            )

        return {
            "status": "success",
            "repositoryId": repository_id,
            "result": result
        }

    except HTTPException:
        raise

    except ValueError as error:
        print(f"[AgentAPI] Workflow validation error: {error}")
        raise HTTPException(
            status_code=400,
            detail=_sanitize_agent_error_text(str(error))
        )

    except Exception as error:

        print(f"[AgentAPI] Workflow failed with unhandled exception: {error}")
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=f"Agent workflow execution failed: {_sanitize_agent_error_text(str(error))}"
        )


# ==========================================
# GET TASK STATUS & DETAILS
# ==========================================

@app.get("/agents/{repository_id}/tasks/{task_id}")
def get_agent_task_status(
    repository_id: str,
    task_id: str
):
    services = get_agent_services(repository_id)

    try:
        task = services["orchestrator"].task_manager.get_task(task_id)

        if task is None:
            raise HTTPException(
                status_code=404,
                detail=f"Task '{task_id}' not found."
            )

        return {
            "status": "success",
            "repositoryId": repository_id,
            "task": task.to_dict()
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve task status: {error}"
        )


@app.get("/agents/{repository_id}/tasks")
def list_agent_tasks(repository_id: str):
    services = get_agent_services(repository_id)

    try:
        all_tasks = services["orchestrator"].task_manager.list_tasks()
        repo_tasks = [
            t for t in all_tasks
            if t.get("repository_id") == repository_id
        ]

        return {
            "status": "success",
            "repositoryId": repository_id,
            "tasks": repo_tasks
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to list tasks: {error}"
        )


# ==========================================
# GET APPROVAL DETAILS
# ==========================================

@app.get(
    "/agents/{repository_id}/approvals/{approval_id}"
)
def get_agent_approval(
    repository_id: str,
    approval_id: str
):

    services = get_agent_services(repository_id)

    try:

        approval = services["approval_manager"].get_approval(
            approval_id
        )

        record = services["approval_manager"]._get_record(approval_id)

        approval_data = dict(approval)
        if "proposal" not in approval_data and "proposal" in record:
            approval_data["proposal"] = record["proposal"]
        if "review" not in approval_data and "review" in record:
            approval_data["review"] = record["review"]

        return {
            "status": "success",
            "repositoryId": repository_id,
            "approval": approval_data
        }

    except KeyError:

        raise HTTPException(
            status_code=404,
            detail="Approval request not found."
        )


# ==========================================
# APPROVE PROPOSAL
# ==========================================

@app.post(
    "/agents/{repository_id}/approvals/{approval_id}/approve"
)
def approve_agent_proposal(
    repository_id: str,
    approval_id: str
):

    services = get_agent_services(repository_id)

    try:

        result = services["approval_workflow"].approve_request(
            approval_id
        )

        return {
            "status": "success",
            "repositoryId": repository_id,
            "result": result
        }

    except KeyError:

        raise HTTPException(
            status_code=404,
            detail="Approval request not found."
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ==========================================
# REJECT PROPOSAL
# ==========================================

@app.post(
    "/agents/{repository_id}/approvals/{approval_id}/reject"
)
def reject_agent_proposal(
    repository_id: str,
    approval_id: str,
    request: AgentRejectRequest
):

    services = get_agent_services(repository_id)

    try:

        result = services["approval_workflow"].reject_request(
            approval_id=approval_id,
            reason=request.reason
        )

        return {
            "status": "success",
            "repositoryId": repository_id,
            "result": result
        }

    except KeyError:

        raise HTTPException(
            status_code=404,
            detail="Approval request not found."
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ==========================================
# EXECUTE APPROVED PROPOSAL
# ==========================================

@app.post(
    "/agents/{repository_id}/approvals/{approval_id}/execute"
)
def execute_agent_proposal(
    repository_id: str,
    approval_id: str
):

    services = get_agent_services(repository_id)

    try:

        # SafePatchExecutor independently verifies
        # that the proposal has been approved.

        result = services["approval_workflow"].execute_approved(
            approval_id
        )

        if not result.get("success"):

            raise HTTPException(
                status_code=400,
                detail=result
            )

        return {
            "status": "success",
            "repositoryId": repository_id,
            "result": result
        }

    except KeyError:

        raise HTTPException(
            status_code=404,
            detail="Approval request not found."
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except HTTPException:
        raise

    except Exception as error:

        print(f"[AgentAPI] Patch execution failed: {error}")

        raise HTTPException(
            status_code=500,
            detail="Approved patch execution failed."
        )


# ==========================================
# TESTING & DOCUMENTATION INTELLIGENCE — PHASE 6
# ==========================================

from typing import Optional
from agents.testing.test_execution_agent import TestExecutionAgent
from agents.testing.test_analysis_agent import TestAnalysisAgent
from agents.testing.test_generation_agent import TestGenerationAgent
from agents.documentation.documentation_agent import DocumentationAgent


class TestRunRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    test_file: Optional[str] = Field(None, alias="testFile")
    framework: Optional[str] = None

    class Config:
        populate_by_name = True


class TestGenerateRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    target_file: str = Field(..., alias="targetFile")
    context_notes: str = Field("", alias="contextNotes")

    class Config:
        populate_by_name = True


class DocumentationGenerateRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    doc_type: str = Field("readme", alias="docType")
    target_file: Optional[str] = Field(None, alias="targetFile")

    class Config:
        populate_by_name = True


@app.post("/testing/run")
def run_tests_endpoint(request: TestRunRequest):
    """
    Executes repository tests in an allowlisted sandbox and analyzes failures.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        executor = TestExecutionAgent(repository_path=str(source_dir))

        exec_result = executor.execute_tests(
            framework=request.framework,
            test_file=request.test_file
        )

        analysis_result = None
        if not exec_result.get("passed", True) or exec_result.get("failed_tests", 0) > 0:
            analyzer = TestAnalysisAgent()
            analysis_result = analyzer.analyze_failures(exec_result)

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "execution": exec_result,
            "analysis": analysis_result
        }

    except HTTPException:
        raise
    except Exception as error:
        print(f"[TestingAPI] Test execution failed: {error}")
        raise HTTPException(
            status_code=500,
            detail=f"Test execution failed: {error}"
        )


@app.post("/testing/generate")
def generate_tests_endpoint(request: TestGenerateRequest):
    """
    Generates structured, framework-compliant unit tests for a target file.
    Does not modify repository files directly.
    """
    try:
        target_path = resolve_review_target(request.repository_id, request.target_file)
        source_code = target_path.read_text(encoding="utf-8")

        source_dir = resolve_repository_source(request.repository_id)
        generator = TestGenerationAgent(repository_path=str(source_dir))

        result = generator.generate_tests(
            target_file=request.target_file,
            source_code=source_code,
            context_notes=request.context_notes
        )

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "test_generation": result
        }

    except HTTPException:
        raise
    except Exception as error:
        print(f"[TestingAPI] Test generation failed: {error}")
        raise HTTPException(
            status_code=500,
            detail=f"Test generation failed: {error}"
        )


@app.post("/documentation/generate")
def generate_documentation_endpoint(request: DocumentationGenerateRequest):
    """
    Generates README, API reference, or Architecture documentation.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        doc_agent = DocumentationAgent(repository_path=str(source_dir))

        # Build repository structure summary
        files = [p.name for p in source_dir.glob("*") if not p.name.startswith(".")]
        structure_summary = f"Files in root: {', '.join(files[:20])}"

        result = doc_agent.generate_documentation(
            doc_type=request.doc_type,
            repo_structure_summary=structure_summary,
            target_file=request.target_file
        )

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "documentation": result
        }

    except HTTPException:
        raise
    except Exception as error:
        print(f"[DocumentationAPI] Documentation generation failed: {error}")
        raise HTTPException(
            status_code=500,
            detail=f"Documentation generation failed: {error}"
        )


# ==========================================
# PHASE 7 — ADVANCED ENGINEERING & ANALYTICS
# ==========================================

from analytics.health_analyzer import RepositoryHealthAnalyzer
from analytics.tech_debt_analyzer import TechnicalDebtAnalyzer
from analytics.dependency_analyzer import DependencyAnalyzer
from analytics.architecture_analyzer import ArchitectureAnalyzer
from analytics.recommendation_agent import RecommendationAgent


class AnalyticsRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")

    class Config:
        populate_by_name = True


@app.post("/analytics/health")
def get_repository_health(request: AnalyticsRequest):
    """
    Computes overall repository health score, maintainability, testability, and grade.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        analyzer = RepositoryHealthAnalyzer(str(source_dir))
        data = analyzer.analyze()
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "health": data
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[AnalyticsAPI] Health analysis failed: {error}")
        raise HTTPException(status_code=500, detail=f"Health analysis failed: {error}")


@app.post("/analytics/tech-debt")
def get_technical_debt(request: AnalyticsRequest):
    """
    Identifies code smells, anti-patterns, maintainability index, and estimated remediation effort.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        analyzer = TechnicalDebtAnalyzer(str(source_dir))
        data = analyzer.analyze()
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "tech_debt": data
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[AnalyticsAPI] Technical debt analysis failed: {error}")
        raise HTTPException(status_code=500, detail=f"Technical debt analysis failed: {error}")


@app.post("/analytics/dependencies")
def get_dependency_intelligence(request: AnalyticsRequest):
    """
    Parses manifest files (requirements.txt, package.json) and reports dependency inventory and hygiene.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        analyzer = DependencyAnalyzer(str(source_dir))
        data = analyzer.analyze()
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "dependencies": data
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[AnalyticsAPI] Dependency analysis failed: {error}")
        raise HTTPException(status_code=500, detail=f"Dependency analysis failed: {error}")


@app.post("/analytics/architecture")
def get_architecture_analysis(request: AnalyticsRequest):
    """
    Extracts topological layers, entrypoints, and generates interactive Mermaid diagrams.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        analyzer = ArchitectureAnalyzer(str(source_dir))
        data = analyzer.analyze()
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "architecture": data
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[AnalyticsAPI] Architecture analysis failed: {error}")
        raise HTTPException(status_code=500, detail=f"Architecture analysis failed: {error}")


@app.post("/analytics/recommendations")
def get_engineering_recommendations(request: AnalyticsRequest):
    """
    Synthesizes health, tech debt, dependencies, and architecture into prioritized action items.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        health = RepositoryHealthAnalyzer(str(source_dir)).analyze()
        debt = TechnicalDebtAnalyzer(str(source_dir)).analyze()
        deps = DependencyAnalyzer(str(source_dir)).analyze()
        arch = ArchitectureAnalyzer(str(source_dir)).analyze()

        agent = RecommendationAgent()
        recs = agent.generate_recommendations(health, debt, deps, arch)

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "recommendations": recs
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[AnalyticsAPI] Recommendation generation failed: {error}")
        raise HTTPException(status_code=500, detail=f"Recommendation generation failed: {error}")


@app.post("/analytics/full")
def get_full_analytics_suite(request: AnalyticsRequest):
    """
    Runs full comprehensive repository audit across all engineering intelligence dimensions.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        health = RepositoryHealthAnalyzer(str(source_dir)).analyze()
        debt = TechnicalDebtAnalyzer(str(source_dir)).analyze()
        deps = DependencyAnalyzer(str(source_dir)).analyze()
        arch = ArchitectureAnalyzer(str(source_dir)).analyze()

        agent = RecommendationAgent()
        recs = agent.generate_recommendations(health, debt, deps, arch)

        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "health": health,
            "tech_debt": debt,
            "dependencies": deps,
            "architecture": arch,
            "recommendations": recs
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[AnalyticsAPI] Full analytics audit failed: {error}")
        raise HTTPException(status_code=500, detail=f"Full analytics audit failed: {error}")


# ==========================================
# CODEBASE DEPENDENCY GRAPH EXPLORER ENDPOINTS
# ==========================================

from repository_graph.graph_builder import RepositoryGraphBuilder


class GraphDataRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    include_external: bool = Field(False, alias="includeExternal")
    max_nodes: int = Field(500, alias="maxNodes")

    class Config:
        populate_by_name = True


class GraphTraceRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    source_id: str = Field(..., alias="sourceId")
    target_id: str = Field(..., alias="targetId")

    class Config:
        populate_by_name = True


class GraphImpactRequest(BaseModel):
    repository_id: str = Field(..., alias="repositoryId")
    target_file_id: str = Field(..., alias="targetFileId")
    max_depth: int = Field(5, alias="maxDepth")

    class Config:
        populate_by_name = True


@app.post("/graph/data")
def get_graph_data(request: GraphDataRequest):
    """
    Statically analyzes repository source files to construct the full interactive
    dependency network graph, communities, and topological analytics.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        builder = RepositoryGraphBuilder(str(source_dir))
        data = builder.build_graph(
            include_external=request.include_external,
            max_nodes=request.max_nodes
        )
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            **data
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[GraphAPI] Failed to generate graph data: {error}")
        raise HTTPException(status_code=500, detail=f"Failed to generate dependency graph: {error}")


@app.post("/graph/trace")
def trace_graph_path(request: GraphTraceRequest):
    """
    Finds the shortest directed dependency path between source and target nodes.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        builder = RepositoryGraphBuilder(str(source_dir))
        builder.build_graph()
        trace_result = builder.trace_path(request.source_id, request.target_id)
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "trace": trace_result
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[GraphAPI] Failed to trace dependency path: {error}")
        raise HTTPException(status_code=500, detail=f"Failed to trace dependency path: {error}")


@app.post("/graph/impact")
def calculate_blast_radius(request: GraphImpactRequest):
    """
    Calculates cascading downstream blast radius and affected files for a given target file.
    """
    try:
        source_dir = resolve_repository_source(request.repository_id)
        builder = RepositoryGraphBuilder(str(source_dir))
        builder.build_graph()
        impact_result = builder.calculate_impact(request.target_file_id, request.max_depth)
        return {
            "status": "success",
            "repositoryId": request.repository_id,
            "impact": impact_result
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[GraphAPI] Failed to calculate blast radius: {error}")
        raise HTTPException(status_code=500, detail=f"Failed to calculate blast radius: {error}")




