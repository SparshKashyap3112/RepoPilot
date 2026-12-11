import { Request, Response } from 'express';
import { GraphService } from '../services/graph.service';
import { RepositoryService } from '../services/repository.service';

function paramToString(val: string | string[] | undefined): string {
  if (!val) return '';
  return Array.isArray(val) ? val[0] || '' : val;
}

function handleGraphError(res: Response, error: unknown, context: string): void {
  console.error(`[Graph Controller Error - ${context}]:`, error);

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
      message: 'Graph analysis timed out.',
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
  const rawId = req.body?.repositoryId || req.body?.repository_id || paramToString(req.params.repositoryId) || paramToString(req.query.repositoryId as string);
  if (!rawId || typeof rawId !== 'string' || !rawId.trim()) {
    res.status(400).json({
      status: 'error',
      message: 'A valid repositoryId is required.',
    });
    return null;
  }

  const repoId = rawId.trim();
  const repo = await RepositoryService.getRepositoryById(repoId);
  if (!repo) {
    res.status(404).json({
      status: 'error',
      message: `Repository "${repoId}" not found.`,
    });
    return null;
  }

  return repoId;
}

export class GraphController {
  public static async getGraphData(req: Request, res: Response): Promise<void> {
    try {
      const repoId = await validateRepo(req, res);
      if (!repoId) return;

      const includeExternal = req.body?.includeExternal === true || req.query.includeExternal === 'true';
      const maxNodes = Number(req.body?.maxNodes || req.query.maxNodes) || 500;

      const data = await GraphService.getGraphData(repoId, includeExternal, maxNodes);
      res.json(data);
    } catch (error) {
      handleGraphError(res, error, 'getGraphData');
    }
  }

  public static async tracePath(req: Request, res: Response): Promise<void> {
    try {
      const repoId = await validateRepo(req, res);
      if (!repoId) return;

      const sourceId = req.body?.sourceId || paramToString(req.query.sourceId as string);
      const targetId = req.body?.targetId || paramToString(req.query.targetId as string);

      if (!sourceId || !targetId) {
        res.status(400).json({
          status: 'error',
          message: 'Both sourceId and targetId are required for path tracing.',
        });
        return;
      }

      const result = await GraphService.tracePath(repoId, sourceId, targetId);
      res.json(result);
    } catch (error) {
      handleGraphError(res, error, 'tracePath');
    }
  }

  public static async calculateImpact(req: Request, res: Response): Promise<void> {
    try {
      const repoId = await validateRepo(req, res);
      if (!repoId) return;

      const targetFileId = req.body?.targetFileId || paramToString(req.query.targetFileId as string);
      if (!targetFileId) {
        res.status(400).json({
          status: 'error',
          message: 'targetFileId is required for downstream impact analysis.',
        });
        return;
      }

      const maxDepth = Number(req.body?.maxDepth || req.query.maxDepth) || 5;
      const result = await GraphService.calculateImpact(repoId, targetFileId, maxDepth);
      res.json(result);
    } catch (error) {
      handleGraphError(res, error, 'calculateImpact');
    }
  }
}

