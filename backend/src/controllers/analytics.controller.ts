import { Request, Response } from 'express';
import { AnalyticsService } from '../services/analytics.service';
import { RepositoryService } from '../services/repository.service';

function paramToString(val: string | string[] | undefined): string {
  if (!val) return '';
  return Array.isArray(val) ? val[0] || '' : val;
}

function handleAnalyticsError(res: Response, error: unknown, context: string): void {
  console.error(`[Analytics Controller Error - ${context}]:`, error);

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
      message: 'Analytics calculation timed out.',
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

async function validateRepo(req: Request, res: Response): Promise<string | null> {
  const rawId = req.body?.repositoryId || req.body?.repository_id || paramToString(req.params.repositoryId);
  if (!rawId || typeof rawId !== 'string' || !rawId.trim()) {
    res.status(400).json({
      status: 'error',
      message: 'A valid repositoryId is required.',
    });
    return null;
  }

  const cleanId = rawId.trim();
  const repo = await RepositoryService.getRepositoryById(cleanId);
  if (!repo) {
    res.status(404).json({
      status: 'error',
      message: `Repository with ID "${cleanId}" was not found.`,
    });
    return null;
  }

  return cleanId;
}

export const getHealthController = async (req: Request, res: Response): Promise<void> => {
  try {
    const repoId = await validateRepo(req, res);
    if (!repoId) return;

    const result = await AnalyticsService.getHealth(repoId);
    res.status(200).json({ status: 'success', repositoryId: repoId, health: result.health });
  } catch (error) {
    handleAnalyticsError(res, error, 'getHealth');
  }
};

export const getTechDebtController = async (req: Request, res: Response): Promise<void> => {
  try {
    const repoId = await validateRepo(req, res);
    if (!repoId) return;

    const result = await AnalyticsService.getTechnicalDebt(repoId);
    res.status(200).json({ status: 'success', repositoryId: repoId, tech_debt: result.tech_debt });
  } catch (error) {
    handleAnalyticsError(res, error, 'getTechDebt');
  }
};

export const getDependenciesController = async (req: Request, res: Response): Promise<void> => {
  try {
    const repoId = await validateRepo(req, res);
    if (!repoId) return;

    const result = await AnalyticsService.getDependencies(repoId);
    res.status(200).json({ status: 'success', repositoryId: repoId, dependencies: result.dependencies });
  } catch (error) {
    handleAnalyticsError(res, error, 'getDependencies');
  }
};

export const getArchitectureController = async (req: Request, res: Response): Promise<void> => {
  try {
    const repoId = await validateRepo(req, res);
    if (!repoId) return;

    const result = await AnalyticsService.getArchitecture(repoId);
    res.status(200).json({ status: 'success', repositoryId: repoId, architecture: result.architecture });
  } catch (error) {
    handleAnalyticsError(res, error, 'getArchitecture');
  }
};

export const getRecommendationsController = async (req: Request, res: Response): Promise<void> => {
  try {
    const repoId = await validateRepo(req, res);
    if (!repoId) return;

    const result = await AnalyticsService.getRecommendations(repoId);
    res.status(200).json({ status: 'success', repositoryId: repoId, recommendations: result.recommendations });
  } catch (error) {
    handleAnalyticsError(res, error, 'getRecommendations');
  }
};

export const getFullSuiteController = async (req: Request, res: Response): Promise<void> => {
  try {
    const repoId = await validateRepo(req, res);
    if (!repoId) return;

    const result = await AnalyticsService.getFullSuite(repoId);
    res.status(200).json({
      status: 'success',
      repositoryId: repoId,
      health: result.health,
      tech_debt: result.tech_debt,
      dependencies: result.dependencies,
      architecture: result.architecture,
      recommendations: result.recommendations,
    });
  } catch (error) {
    handleAnalyticsError(res, error, 'getFullSuite');
  }
};

