import { apiClient } from './api';
import type {
  AgentTaskResult,
  ApprovalRequest,
  ProposalExecutionResult,
} from '../types/agent';

export const agentService = {
  /**
   * Starts a multi-agent workflow for the given task.
   */
  async runWorkflow(
    repositoryId: string,
    userRequest: string
  ): Promise<{ status: string; repositoryId: string; result: AgentTaskResult }> {
    return apiClient<{ status: string; repositoryId: string; result: AgentTaskResult }>(
      '/api/agents/run',
      {
        method: 'POST',
        body: JSON.stringify({
          repositoryId,
          userRequest,
        }),
      }
    );
  },

  /**
   * Retrieves task status and execution log.
   */
  async getTaskStatus(
    repositoryId: string,
    taskId: string
  ): Promise<{ status: string; repositoryId: string; task: any }> {
    return apiClient<{ status: string; repositoryId: string; task: any }>(
      `/api/agents/${encodeURIComponent(repositoryId)}/tasks/${encodeURIComponent(taskId)}`,
      { method: 'GET' }
    );
  },

  /**
   * Lists tasks for a repository.
   */
  async listTasks(
    repositoryId: string
  ): Promise<{ status: string; repositoryId: string; tasks: any[] }> {
    return apiClient<{ status: string; repositoryId: string; tasks: any[] }>(
      `/api/agents/${encodeURIComponent(repositoryId)}/tasks`,
      { method: 'GET' }
    );
  },

  /**
   * Retrieves human approval details.
   */
  async getApproval(
    repositoryId: string,
    approvalId: string
  ): Promise<{ status: string; repositoryId: string; approval: ApprovalRequest }> {
    return apiClient<{ status: string; repositoryId: string; approval: ApprovalRequest }>(
      `/api/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}`,
      { method: 'GET' }
    );
  },

  /**
   * Approves a proposal.
   */
  async approveProposal(
    repositoryId: string,
    approvalId: string
  ): Promise<{ status: string; repositoryId: string; result: { success: boolean; status: string; message: string; approval?: any } }> {
    return apiClient<{ status: string; repositoryId: string; result: { success: boolean; status: string; message: string; approval?: any } }>(
      `/api/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}/approve`,
      { method: 'POST' }
    );
  },

  /**
   * Rejects a proposal with reason.
   */
  async rejectProposal(
    repositoryId: string,
    approvalId: string,
    reason?: string
  ): Promise<{ status: string; repositoryId: string; result: { success: boolean; status: string; message: string; approval?: any } }> {
    return apiClient<{ status: string; repositoryId: string; result: { success: boolean; status: string; message: string; approval?: any } }>(
      `/api/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ reason: reason || 'Rejected by user' }),
      }
    );
  },

  /**
   * Executes approved code changes safely with rollback support.
   */
  async executeApproved(
    repositoryId: string,
    approvalId: string
  ): Promise<{ status: string; repositoryId: string; result: ProposalExecutionResult }> {
    return apiClient<{ status: string; repositoryId: string; result: ProposalExecutionResult }>(
      `/api/agents/${encodeURIComponent(repositoryId)}/approvals/${encodeURIComponent(approvalId)}/execute`,
      { method: 'POST' }
    );
  },
};

