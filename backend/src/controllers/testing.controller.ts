import { Request, Response } from 'express';
import { TestingService } from '../services/testing.service';
import { RepositoryService } from '../services/repository.service';

function handleTestingError(res: Response, error: unknown, context: string): void {
  console.error(`[Testing Controller Error - ${context}]:`, error);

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
      message: 'Test execution or generation timed out.',
    });
    return;
  }

  const isNotFound = errorMessage.includes('not found') || errorMessage.includes('404');
  if (isNotFound) {
    res.status(404).json({
      status: 'error',
      message: errorMessage,
    });
    return;
  }

  res.status(400).json({
    status: 'error',
    message: errorMessage,
  });
}

/**
 * POST /api/testing/run
 * Executes tests and returns parsed results with automated failure diagnosis.
 */
export const runTestsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawRepoId = req.body.repositoryId || req.body.repository_id;
    const rawTestFile = req.body.testFile || req.body.test_file;
    const rawFramework = req.body.framework;

    if (!rawRepoId || typeof rawRepoId !== 'string' || !rawRepoId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A valid repositoryId is required.',
      });
      return;
    }

    const cleanRepoId = rawRepoId.trim();
    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await TestingService.runTests(cleanRepoId, rawTestFile, rawFramework);

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      execution: result.execution,
      analysis: result.analysis || null,
      generated_tests: result.generated_tests || [],
    });
  } catch (error) {
    handleTestingError(res, error, 'runTests');
  }
};

/**
 * POST /api/testing/generate
 * Generates test cases for a target source file without writing to disk.
 */
export const generateTestsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawRepoId = req.body.repositoryId || req.body.repository_id;
    const rawTargetFile = req.body.targetFile || req.body.target_file || req.body.file_path;
    const rawContextNotes = req.body.contextNotes || req.body.context_notes || '';

    if (!rawRepoId || typeof rawRepoId !== 'string' || !rawRepoId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A valid repositoryId is required.',
      });
      return;
    }

    const cleanRepoId = rawRepoId.trim();
    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    if (!rawTargetFile || typeof rawTargetFile !== 'string' || !rawTargetFile.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'targetFile path is required for test generation.',
      });
      return;
    }

    const result = await TestingService.generateTests(
      cleanRepoId,
      rawTargetFile.trim(),
      typeof rawContextNotes === 'string' ? rawContextNotes : ''
    );

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      test_generation: result.test_generation,
    });
  } catch (error) {
    handleTestingError(res, error, 'generateTests');
  }
};

/**
 * POST /api/documentation/generate (or POST /api/testing/documentation)
 * Generates technical documentation (README, API, Architecture).
 */
export const generateDocumentationController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawRepoId = req.body.repositoryId || req.body.repository_id;
    const rawDocType = req.body.docType || req.body.doc_type;
    const rawTargetFile = req.body.targetFile || req.body.target_file || req.body.file_path;

    if (!rawRepoId || typeof rawRepoId !== 'string' || !rawRepoId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A valid repositoryId is required.',
      });
      return;
    }

    const cleanRepoId = rawRepoId.trim();
    const repository = await RepositoryService.getRepositoryById(cleanRepoId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanRepoId}" was not found.`,
      });
      return;
    }

    const result = await TestingService.generateDocumentation(
      cleanRepoId,
      typeof rawDocType === 'string' ? rawDocType : 'readme',
      typeof rawTargetFile === 'string' ? rawTargetFile : undefined
    );

    res.status(200).json({
      status: 'success',
      repositoryId: cleanRepoId,
      documentation: result.documentation,
    });
  } catch (error) {
    handleTestingError(res, error, 'generateDocumentation');
  }
};
