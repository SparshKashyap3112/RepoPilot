import { config } from '../config/env';

export interface AgentWorkflowResponse {
  status: string;
  repositoryId: string;
  result: {
    success: boolean;
    task_id: string;
    status: string;
    execution_plan?: any;
    code_proposal?: any;
    code_review?: any;
    approval_request?: any;
    approval_id?: string | null;
    completed_agents: string[];
    execution_log: Array<{ agent: string; message: string; timestamp: string }>;
    errors: Array<{ agent: string; error: string; timestamp: string }>;
  };
}

export interface TaskStatusResponse {
  status: string;
  repositoryId: string;
  task: {
    task_id: string;
    user_request: string;
    repository_id: string;
    status: string;
    completed_agents: string[];
    errors: Array<{ agent: string; error: string; timestamp: string }>;
    execution_log: Array<{ agent: string; message: string; timestamp: string }>;
    context: Record<string, any>;
    created_at: string;
    updated_at: string;
  };
}

export interface TaskListResponse {
  status: string;
  repositoryId: string;
  tasks: Array<TaskStatusResponse['task']>;
}

export interface ApprovalDetailResponse {
  status: string;
  repositoryId: string;
  approval: {
    approval_id: string;
    task_id: string;
    status: 'pending' | 'approved' | 'rejected';
    fingerprint: string;
    limits: Record<string, any>;
    decision: string | null;
    proposal?: any;
    review?: any;
  };
}

export interface ApprovalActionResponse {
  status: string;
  repositoryId: string;
  result: {
    success: boolean;
    status: string;
    approval_id: string;
    message: string;
    approval?: any;
  };
}

export interface ExecutionResponse {
  status: string;
  repositoryId: string;
  result: {
    success: boolean;
    status: string;
    applied: boolean;
    message?: string;
    results: any[];
  };
}

export class AgentServiceError extends Error {
  statusCode: number;
  errors?: string[];
  result?: any;

  constructor(message: string, statusCode: number = 500, errors?: string[], result?: any) {
    super(message);
    this.name = 'AgentServiceError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.result = result;
  }
}

export class AgentService {
  private static getBaseUrl(): string {
    return config.aiServiceUrl.replace(/\/+$/, '');
  }

  private static async request<T>(
    endpoint: string,
    options: {
      method?: 'GET' | 'POST';
      body?: Record<string, any>;
      timeoutMs?: number;
    } = {}
  ): Promise<T> {
    const { method = 'POST', body, timeoutMs = 120000 } = options;
    const url = `${this.getBaseUrl()}${endpoint}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        let errorDetail = `AI Service returned HTTP ${response.status}`;
        let errors: string[] | undefined;
        let partialResult: any;

        try {
          const errJson = await response.json();
          if (errJson.detail) {
            if (typeof errJson.detail === 'string') {
              errorDetail = errJson.detail;
            } else {
              const detailObj = errJson.detail;
              const rawErrors: string[] = Array.isArray(detailObj.errors)
                ? detailObj.errors
                : Array.isArray(detailObj.result?.errors)
                ? detailObj.result.errors
                : [];

              if (rawErrors.length > 0) {
                errors = rawErrors;
                errorDetail = detailObj.message && detailObj.message !== 'Agent workflow failed.'
                  ? detailObj.message
                  : `Agent workflow failed: ${rawErrors[rawErrors.length - 1]}`;
              } else {
                errorDetail = detailObj.message || JSON.stringify(detailObj);
              }

              if (detailObj.result) {
                partialResult = detailObj.result;
              }
            }
          } else if (errJson.message) {
            errorDetail = errJson.message;
          }
        } catch {
          const text = await response.text();
          if (text) errorDetail = text;
        }
        throw new AgentServiceError(errorDetail, response.status, errors, partialResult);
      }

      return (await response.json()) as T;
    } catch (error: any) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        throw new Error(`AI Agent request timed out after ${timeoutMs / 1000}s`);
      }
      throw error;
    }
  }

  /**
   * Starts a multi-agent autonomous engineering workflow.
   */
  public static async runWorkflow(
    repositoryId: string,
    userRequest: string
  ): Promise<AgentWorkflowResponse> {
    return this.request<AgentWorkflowResponse>('/agents/run', {
      method: 'POST',
      body: {
        repositoryId,
        userRequest,
      },
      timeoutMs: 180000, // 3 minutes timeout for complete multi-agent pipeline
    });
  }

  /**
   * Retrieves status and execution log for a specific task.
   */
  public static async getTaskStatus(
    repositoryId: string,
    taskId: string
  ): Promise<TaskStatusResponse> {
    return this.request<TaskStatusResponse>(
      `/agents/${encodeURIComponent(repositoryId)}/tasks/${encodeURIComponent(taskId)}`,
      { method: 'GET', timeoutMs: 30000 }
    );
  }

  /**
   * Lists all agent tasks for a repository.
   */
  public static async listTasks(repositoryId: string): Promise<TaskListResponse> {
    return this.request<TaskListResponse>(
      `/agents/${encodeURIComponent(repositoryId)}/tasks`,
      { method: 'GET', timeoutMs: 30000 }
    );
  }

  /**
   * Retrieves approval details (proposal snapshot, review findings, decision status).
   */
  public static async getApproval(
    repositoryId: string,
    approvalId: string
  ): Promise<ApprovalDetailResponse> {
    return this.request<ApprovalDetailResponse>(
      `/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}`,
      { method: 'GET', timeoutMs: 30000 }
    );
  }

  /**
   * Approves a pending code proposal.
   */
  public static async approveProposal(
    repositoryId: string,
    approvalId: string
  ): Promise<ApprovalActionResponse> {
    return this.request<ApprovalActionResponse>(
      `/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}/approve`,
      { method: 'POST', timeoutMs: 30000 }
    );
  }

  /**
   * Rejects a pending code proposal with reason.
   */
  public static async rejectProposal(
    repositoryId: string,
    approvalId: string,
    reason?: string
  ): Promise<ApprovalActionResponse> {
    return this.request<ApprovalActionResponse>(
      `/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}/reject`,
      {
        method: 'POST',
        body: { reason: reason || 'Rejected by user' },
        timeoutMs: 30000,
      }
    );
  }

  /**
   * Executes approved code proposal safely using SafePatchExecutor.
   */
  public static async executeApproved(
    repositoryId: string,
    approvalId: string
  ): Promise<ExecutionResponse> {
    return this.request<ExecutionResponse>(
      `/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}/execute`,
      { method: 'POST', timeoutMs: 60000 }
    );
  }
}

