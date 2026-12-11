import { config } from '../config/env';

export interface CodeReviewResponse {
  status: string;
  repositoryId: string;
  review: {
    review_summary: string;
    overall_risk: string;
    findings: any[];
    total_findings: number;
    severity_summary: {
      critical: number;
      high: number;
      medium: number;
      low: number;
    };
    files_reviewed?: number;
    total_added_lines?: number;
    total_deleted_lines?: number;
  };
}

export interface ReviewScoreResponse {
  status: string;
  result: any;
}

export interface PatchGenerateResponse {
  status: string;
  repositoryId: string;
  patch: {
    file_path: string;
    explanation: string;
    original_code: string;
    fixed_code: string;
    unified_diff: string;
    requires_validation: boolean;
    applied: boolean;
  };
}

export interface PatchValidateResponse {
  status: string;
  repositoryId: string;
  validation: {
    valid: boolean;
    errors: string[];
    file_path?: string;
    target_path?: string;
    original_hash?: string;
    fixed_hash?: string;
    message?: string;
    requires_approval?: boolean;
    applied?: boolean;
  };
}

export interface PatchApplyResponse {
  status: string;
  repositoryId: string;
  result: {
    success: boolean;
    message: string;
    file_path: string;
    backup_path: string;
    fixed_hash: string;
    applied: boolean;
  };
}

export interface PatchRollbackResponse {
  status: string;
  repositoryId: string;
  result: {
    success: boolean;
    message: string;
    restored_file?: string;
  };
}

export class ReviewService {
  private static getBaseUrl(): string {
    return config.aiServiceUrl.replace(/\/+$/, '');
  }

  private static async request<T>(
    endpoint: string,
    body: Record<string, any>,
    timeoutMs: number = 60000
  ): Promise<T> {
    const url = `${this.getBaseUrl()}${endpoint}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        let errorDetail = `AI Service returned HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson.detail) {
            errorDetail = typeof errJson.detail === 'string'
              ? errJson.detail
              : JSON.stringify(errJson.detail);
          } else if (errJson.message) {
            errorDetail = errJson.message;
          }
        } catch {
          const text = await response.text();
          if (text) errorDetail = text;
        }
        throw new Error(errorDetail);
      }

      return (await response.json()) as T;
    } catch (error: any) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        throw new Error(`AI service request timed out after ${timeoutMs / 1000}s`);
      }
      throw error;
    }
  }

  /**
   * Reviews Git diff changes for a repository using the AI service.
   */
  public static async reviewDiff(
    repositoryId: string,
    diff: string,
    repositoryContext: string = ''
  ): Promise<CodeReviewResponse> {
    return this.request<CodeReviewResponse>(
      '/review',
      {
        repositoryId,
        diff,
        repository_context: repositoryContext,
      },
      120000 // 2 minutes timeout for LLM diff review
    );
  }

  /**
   * Scores and prioritizes review findings.
   */
  public static async scoreReview(
    review: Record<string, any>
  ): Promise<ReviewScoreResponse> {
    return this.request<ReviewScoreResponse>('/review/score', { review });
  }

  /**
   * Generates a patch for a specific review finding.
   */
  public static async generatePatch(
    repositoryId: string,
    finding: Record<string, any>
  ): Promise<PatchGenerateResponse> {
    return this.request<PatchGenerateResponse>(
      '/review/patch',
      {
        repositoryId,
        finding,
      },
      90000 // 90 seconds timeout for patch generation
    );
  }

  /**
   * Validates a proposed patch against repository source files.
   */
  public static async validatePatch(
    repositoryId: string,
    patch: Record<string, any>
  ): Promise<PatchValidateResponse> {
    return this.request<PatchValidateResponse>('/review/validate', {
      repositoryId,
      patch,
    });
  }

  /**
   * Applies a patch to a repository source file after approval and verification.
   */
  public static async applyPatch(
    repositoryId: string,
    patch: Record<string, any>,
    validationResult: Record<string, any>,
    approved: boolean
  ): Promise<PatchApplyResponse> {
    return this.request<PatchApplyResponse>('/review/apply', {
      repositoryId,
      patch,
      validationResult,
      approved,
    });
  }

  /**
   * Restores original source code from a verified backup file.
   */
  public static async rollbackPatch(
    repositoryId: string,
    filePath: string,
    backupPath: string,
    expectedCurrentHash: string
  ): Promise<PatchRollbackResponse> {
    return this.request<PatchRollbackResponse>('/review/rollback', {
      repositoryId,
      filePath,
      backupPath,
      expectedCurrentHash,
    });
  }
}

