import { Request, Response } from 'express';
import { AgentService, AgentServiceError } from '../services/agent.service';
import { RepositoryService } from '../services/repository.service';

function paramToString(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return (val[0] || '').trim();
  return val ? String(val).trim() : '';
}

function handleAgentError(res: Response, error: unknown, context: string): void {
  console.error(`[Agent Controller Error - ${context}]:`, error);

  const errorMessage = error instanceof Error ? error.message : 'Unknown internal error';
  const isConnectionError =
    errorMessage.includes('fetch failed') ||
    errorMessage.includes('ECONNREFUSED') ||
    errorMessage.includes('connect ECONNREFUSED');

  if (isConnectionError) {
    res.status(502).json({
      status: 'error',
      message: 'RepoPilot AI Service is currently offline. Please ensure the Python FastAPI service is running on port 8000.',
    });
    return;
  }

  const isTimeout = errorMessage.includes('timed out');
  if (isTimeout) {
    res.status(504).json({
      status: 'error',
      message: 'Agent workflow timed out. Complex tasks may require additional execution time.',
    });
    return;
  }

  const isNotFound =
    errorMessage.includes('not found') ||
    errorMessage.includes('404');

  if (isNotFound) {
    res.status(404).json({
      status: 'error',
      message: errorMessage,
    });
    return;
  }

  if (error instanceof AgentServiceError && error.statusCode === 422) {
    res.status(422).json({
      status: 'error',
      message: error.message,
      errors: error.errors || [],
      result: error.result || null,
    });
    return;
  }

  const isBadRequest =
    errorMessage.includes('Invalid') ||
    errorMessage.includes('required') ||
    errorMessage.includes('empty') ||
    errorMessage.includes('exceeds') ||
    errorMessage.includes('Only pending');

  const statusCode =
    error instanceof AgentServiceError && error.statusCode >= 400 && error.statusCode < 500
      ? error.statusCode
      : isBadRequest
      ? 400
      : 500;

  res.status(statusCode).json({
    status: 'error',
    message: errorMessage,
  });
}

/**
 * POST /api/agents/run
 * Initiates the multi-agent workflow (Planner -> Research -> Coding -> Reviewer -> Approval Request)
 */
export const runAgentWorkflowController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, userRequest } = req.body;

    if (!repositoryId || typeof repositoryId !== 'string' || !repositoryId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A valid repositoryId is required.',
      });
      return;
    }

    const cleanRepoId = repositoryId.trim();
    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    if (!userRequest || typeof userRequest !== 'string' || !userRequest.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A non-empty userRequest is required for the agent workflow.',
      });
      return;
    }

    const result = await AgentService.runWorkflow(cleanRepoId, userRequest.trim());

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      result: result.result,
    });
  } catch (error) {
    handleAgentError(res, error, 'runAgentWorkflow');
  }
};

/**
 * GET /api/agents/:repositoryId/tasks/:taskId
 * Retrieves task execution status, logs, and progress.
 */
export const getTaskStatusController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cleanRepoId = paramToString(req.params.repositoryId);
    const cleanTaskId = paramToString(req.params.taskId);

    if (!cleanRepoId || !cleanTaskId) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId and taskId are required in the path.',
      });
      return;
    }

    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await AgentService.getTaskStatus(cleanRepoId, cleanTaskId);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      task: result.task,
    });
  } catch (error) {
    handleAgentError(res, error, 'getTaskStatus');
  }
};

/**
 * GET /api/agents/:repositoryId/tasks
 * Lists all tasks for a repository.
 */
export const listTasksController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cleanRepoId = paramToString(req.params.repositoryId);

    if (!cleanRepoId) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId is required in the path.',
      });
      return;
    }

    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await AgentService.listTasks(cleanRepoId);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      tasks: result.tasks,
    });
  } catch (error) {
    handleAgentError(res, error, 'listTasks');
  }
};

/**
 * GET /api/agents/:repositoryId/approvals/:approvalId
 * Retrieves approval details.
 */
export const getApprovalController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cleanRepoId = paramToString(req.params.repositoryId);
    const cleanApprovalId = paramToString(req.params.approvalId);

    if (!cleanRepoId || !cleanApprovalId) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId and approvalId are required.',
      });
      return;
    }

    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await AgentService.getApproval(cleanRepoId, cleanApprovalId);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      approval: result.approval,
    });
  } catch (error) {
    handleAgentError(res, error, 'getApproval');
  }
};

/**
 * POST /api/agents/:repositoryId/approvals/:approvalId/approve
 * Approves a pending proposal.
 */
export const approveProposalController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cleanRepoId = paramToString(req.params.repositoryId);
    const cleanApprovalId = paramToString(req.params.approvalId);

    if (!cleanRepoId || !cleanApprovalId) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId and approvalId are required.',
      });
      return;
    }

    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await AgentService.approveProposal(cleanRepoId, cleanApprovalId);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      result: result.result,
    });
  } catch (error) {
    handleAgentError(res, error, 'approveProposal');
  }
};

/**
 * POST /api/agents/:repositoryId/approvals/:approvalId/reject
 * Rejects a pending proposal with reason.
 */
export const rejectProposalController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cleanRepoId = paramToString(req.params.repositoryId);
    const cleanApprovalId = paramToString(req.params.approvalId);
    const { reason } = req.body || {};

    if (!cleanRepoId || !cleanApprovalId) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId and approvalId are required.',
      });
      return;
    }

    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await AgentService.rejectProposal(
      cleanRepoId,
      cleanApprovalId,
      reason
    );

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      result: result.result,
    });
  } catch (error) {
    handleAgentError(res, error, 'rejectProposal');
  }
};

/**
 * POST /api/agents/:repositoryId/approvals/:approvalId/execute
 * Executes approved code changes atomically with rollback guarantee.
 */
export const executeApprovedController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const cleanRepoId = paramToString(req.params.repositoryId);
    const cleanApprovalId = paramToString(req.params.approvalId);

    if (!cleanRepoId || !cleanApprovalId) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId and approvalId are required.',
      });
      return;
    }

    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await AgentService.executeApproved(cleanRepoId, cleanApprovalId);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      result: result.result,
    });
  } catch (error) {
    handleAgentError(res, error, 'executeApproved');
  }
};
