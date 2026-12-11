import { Request, Response } from 'express';
import { ReviewService } from '../services/review.service';
import { RepositoryService } from '../services/repository.service';

/**
 * Normalizes error responses from Python AI service or network failures.
 */
function handleServiceError(res: Response, error: unknown, context: string): void {
  console.error(`[Review Controller Error - ${context}]:`, error);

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
      message: 'AI Service request timed out. Please try again.',
    });
    return;
  }

  // Preserve 400 vs 500 error indicators
  const isBadRequest =
    errorMessage.includes('Invalid') ||
    errorMessage.includes('required') ||
    errorMessage.includes('does not exist') ||
    errorMessage.includes('not found') ||
    errorMessage.includes('traversal');

  res.status(isBadRequest ? 400 : 500).json({
    status: 'error',
    message: errorMessage,
  });
}

/**
 * POST /api/review
 * Reviews Git diff changes using AI Code Review Engine.
 */
export const reviewDiffController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, diff, repositoryContext } = req.body;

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

    if (!diff || typeof diff !== 'string' || !diff.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A non-empty git diff is required for review.',
      });
      return;
    }

    const result = await ReviewService.reviewDiff(
      cleanRepoId,
      diff.trim(),
      typeof repositoryContext === 'string' ? repositoryContext : ''
    );

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      review: result.review,
    });
  } catch (error) {
    handleServiceError(res, error, 'reviewDiff');
  }
};

/**
 * POST /api/review/score
 * Scores and prioritizes review findings.
 */
export const scoreReviewController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { review } = req.body;

    if (!review || typeof review !== 'object') {
      res.status(400).json({
        status: 'error',
        message: 'A valid review object is required.',
      });
      return;
    }

    const result = await ReviewService.scoreReview(review);

    res.status(200).json({
      status: 'success',
      result: result.result,
    });
  } catch (error) {
    handleServiceError(res, error, 'scoreReview');
  }
};

/**
 * POST /api/review/patch
 * Generates proposed fix for a single finding without modifying source code.
 */
export const generatePatchController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, finding } = req.body;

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

    if (!finding || typeof finding !== 'object') {
      res.status(400).json({
        status: 'error',
        message: 'A valid review finding object is required.',
      });
      return;
    }

    const filePath = finding.file_path || finding.filePath;
    if (!filePath || typeof filePath !== 'string') {
      res.status(400).json({
        status: 'error',
        message: 'Finding must contain a valid file_path.',
      });
      return;
    }

    // Standardize finding structure
    const standardizedFinding = {
      ...finding,
      file_path: filePath,
    };

    const result = await ReviewService.generatePatch(cleanRepoId, standardizedFinding);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      patch: result.patch,
    });
  } catch (error) {
    handleServiceError(res, error, 'generatePatch');
  }
};

/**
 * Helper to normalize patch object fields (snake_case vs camelCase)
 */
function normalizePatchObject(raw: any): Record<string, any> {
  return {
    file_path: raw.file_path || raw.filePath,
    original_code: raw.original_code ?? raw.originalCode,
    fixed_code: raw.fixed_code ?? raw.fixedCode,
    unified_diff: raw.unified_diff ?? raw.unifiedDiff,
    explanation: raw.explanation ?? '',
  };
}

/**
 * POST /api/review/validate
 * Validates a proposed patch against actual repository source code.
 */
export const validatePatchController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, patch } = req.body;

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

    if (!patch || typeof patch !== 'object') {
      res.status(400).json({
        status: 'error',
        message: 'A valid patch object is required.',
      });
      return;
    }

    const normalizedPatch = normalizePatchObject(patch);

    if (!normalizedPatch.file_path) {
      res.status(400).json({
        status: 'error',
        message: 'Patch file_path is required.',
      });
      return;
    }

    const result = await ReviewService.validatePatch(cleanRepoId, normalizedPatch);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      validation: result.validation,
    });
  } catch (error) {
    handleServiceError(res, error, 'validatePatch');
  }
};

/**
 * POST /api/review/apply
 * Applies a validated patch only after explicit approval.
 * Independently re-validates the patch on the server before applying.
 */
export const applyPatchController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, patch, approved } = req.body;

    if (approved !== true) {
      res.status(403).json({
        status: 'error',
        message: 'Explicit user approval is required to apply this patch.',
      });
      return;
    }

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

    if (!patch || typeof patch !== 'object') {
      res.status(400).json({
        status: 'error',
        message: 'A valid patch object is required.',
      });
      return;
    }

    const normalizedPatch = normalizePatchObject(patch);

    // CRITICAL SAFETY REQUIREMENT:
    // Do not trust client-supplied validation results without independently
    // revalidating the patch on the server before application.
    const validationCheck = await ReviewService.validatePatch(cleanRepoId, normalizedPatch);

    if (!validationCheck.validation || !validationCheck.validation.valid) {
      res.status(400).json({
        status: 'error',
        message: 'Patch validation failed on server. Patch cannot be applied.',
        validation: validationCheck.validation,
      });
      return;
    }

    const result = await ReviewService.applyPatch(
      cleanRepoId,
      normalizedPatch,
      validationCheck.validation,
      true
    );

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      result: result.result,
    });
  } catch (error) {
    handleServiceError(res, error, 'applyPatch');
  }
};

/**
 * POST /api/review/rollback
 * Restores original source code from a verified backup.
 */
export const rollbackPatchController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, filePath, backupPath, expectedCurrentHash } = req.body;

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

    const targetFile = filePath || req.body.file_path;
    const backupFile = backupPath || req.body.backup_path;
    const currentHash = expectedCurrentHash || req.body.expected_current_hash;

    if (!targetFile || typeof targetFile !== 'string') {
      res.status(400).json({
        status: 'error',
        message: 'filePath is required for rollback.',
      });
      return;
    }

    if (!backupFile || typeof backupFile !== 'string') {
      res.status(400).json({
        status: 'error',
        message: 'backupPath is required for rollback.',
      });
      return;
    }

    if (!currentHash || typeof currentHash !== 'string') {
      res.status(400).json({
        status: 'error',
        message: 'expectedCurrentHash is required for rollback.',
      });
      return;
    }

    const result = await ReviewService.rollbackPatch(
      cleanRepoId,
      targetFile,
      backupFile,
      currentHash
    );

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      result: result.result,
    });
  } catch (error) {
    handleServiceError(res, error, 'rollbackPatch');
  }
};

