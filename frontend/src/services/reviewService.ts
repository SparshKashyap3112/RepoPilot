import { apiClient } from './api';
import type {
  CodeReviewResponse,
  CodeReviewData,
  PatchData,
  PatchValidationData,
  PatchApplyResult,
  PatchRollbackResult,
  ReviewFinding,
} from '../types/review';

export const reviewService = {
  /**
   * Reviews a Git diff using the AI code review pipeline.
   */
  async reviewDiff(
    repositoryId: string,
    diff: string,
    repositoryContext: string = ''
  ): Promise<CodeReviewResponse> {
    return apiClient<CodeReviewResponse>('/api/review', {
      method: 'POST',
      body: JSON.stringify({
        repositoryId,
        diff,
        repositoryContext,
      }),
    });
  },

  /**
   * Re-scores and prioritizes findings.
   */
  async scoreReview(review: CodeReviewData): Promise<{ status: string; result: CodeReviewData }> {
    return apiClient<{ status: string; result: CodeReviewData }>('/api/review/score', {
      method: 'POST',
      body: JSON.stringify({ review }),
    });
  },

  /**
   * Generates a patch for a specific finding.
   */
  async generatePatch(
    repositoryId: string,
    finding: ReviewFinding
  ): Promise<{ status: string; repositoryId: string; patch: PatchData }> {
    return apiClient<{ status: string; repositoryId: string; patch: PatchData }>(
      '/api/review/patch',
      {
        method: 'POST',
        body: JSON.stringify({
          repositoryId,
          finding,
        }),
      }
    );
  },

  /**
   * Validates a patch against repository source files.
   */
  async validatePatch(
    repositoryId: string,
    patch: PatchData
  ): Promise<{ status: string; repositoryId: string; validation: PatchValidationData }> {
    return apiClient<{ status: string; repositoryId: string; validation: PatchValidationData }>(
      '/api/review/validate',
      {
        method: 'POST',
        body: JSON.stringify({
          repositoryId,
          patch,
        }),
      }
    );
  },

  /**
   * Applies an approved and validated patch.
   */
  async applyPatch(
    repositoryId: string,
    patch: PatchData,
    validationResult: PatchValidationData,
    approved: boolean = true
  ): Promise<{ status: string; repositoryId: string; result: PatchApplyResult }> {
    return apiClient<{ status: string; repositoryId: string; result: PatchApplyResult }>(
      '/api/review/apply',
      {
        method: 'POST',
        body: JSON.stringify({
          repositoryId,
          patch,
          validationResult,
          approved,
        }),
      }
    );
  },

  /**
   * Rolls back an applied patch using the verified backup.
   */
  async rollbackPatch(
    repositoryId: string,
    filePath: string,
    backupPath: string,
    expectedCurrentHash: string
  ): Promise<{ status: string; repositoryId: string; result: PatchRollbackResult }> {
    return apiClient<{ status: string; repositoryId: string; result: PatchRollbackResult }>(
      '/api/review/rollback',
      {
        method: 'POST',
        body: JSON.stringify({
          repositoryId,
          filePath,
          backupPath,
          expectedCurrentHash,
        }),
      }
    );
  },
};

