import { Request, Response } from 'express';
import { AIService } from '../services/ai.service';
import { RepositoryService } from '../services/repository.service';

/**
 * Handles repository-aware AI chat requests.
 * POST /api/chat
 */
export const chatWithAI = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { repositoryId, question } = req.body;

    // Validate repository ID
    if (!repositoryId || typeof repositoryId !== 'string' || !repositoryId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'A valid repositoryId is required to start a chat session.',
      });
      return;
    }

    // Validate that the requested repository exists in local storage
    const repository = await RepositoryService.getRepositoryById(repositoryId.trim());
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${repositoryId}" was not found.`,
      });
      return;
    }

    // Validate the user's question
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'Please provide a non-empty question.',
      });
      return;
    }

    const cleanId = repositoryId.trim();

    // Forward request to Python FastAPI service
    const result = await AIService.askAI(cleanId, question.trim());

    // Keep central registry synchronized if FastAPI auto-indexed this repository
    if (repository.indexingStatus !== 'indexed') {
      try {
        const statusRes = await AIService.getIndexStatus(cleanId);
        if (statusRes.status === 'indexed') {
          await RepositoryService.updateRepositoryMetadata(cleanId, {
            indexingStatus: 'indexed',
            indexedFileCount: statusRes.file_count || repository.fileCount,
            indexedChunkCount: statusRes.chunk_count || 0,
            lastIndexedAt: new Date().toISOString(),
            indexingError: null,
          });
        }
      } catch {
        // Non-fatal metadata sync warning
      }
    }

    res.status(200).json({
      status: 'success',
      repositoryId: result.repositoryId,
      question: result.question,
      answer: result.answer,
      sources: result.sources || [],
    });
  } catch (error) {
    console.error('[AI Controller Error - chatWithAI]:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const isConnectionError =
      errorMessage.includes('fetch failed') ||
      errorMessage.includes('ECONNREFUSED') ||
      errorMessage.includes('connect ECONNREFUSED');

    res.status(502).json({
      status: 'error',
      message: isConnectionError
        ? 'RepoPilot AI Service is currently offline. Please ensure the Python FastAPI service is running on port 8000.'
        : errorMessage,
    });
  }
};

/**
 * Triggers repository indexing or re-indexing.
 * POST /api/repositories/:repositoryId/index
 */
export const indexRepositoryController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawId = req.params.repositoryId || req.params.id;
    const repositoryId = Array.isArray(rawId) ? rawId[0] : String(rawId);

    if (!repositoryId || !repositoryId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'Repository ID is required.',
      });
      return;
    }

    const cleanId = repositoryId.trim();
    const repository = await RepositoryService.getRepositoryById(cleanId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanId}" was not found.`,
      });
      return;
    }

    await RepositoryService.updateRepositoryMetadata(cleanId, {
      indexingStatus: 'indexing',
      indexingError: null,
    });

    const force = Boolean(req.body?.force);
    let result;
    try {
      result = await AIService.indexRepository(cleanId, force);
    } catch (indexErr) {
      const msg = indexErr instanceof Error ? indexErr.message : 'Indexing failed';
      await RepositoryService.updateRepositoryMetadata(cleanId, {
        indexingStatus: 'failed',
        indexingError: msg,
      });
      throw indexErr;
    }

    if (result.status === 'indexed') {
      await RepositoryService.updateRepositoryMetadata(cleanId, {
        indexingStatus: 'indexed',
        indexedFileCount: result.file_count,
        indexedChunkCount: result.chunk_count,
        lastIndexedAt: new Date().toISOString(),
        indexingError: null,
      });
    } else if (result.status === 'failed') {
      await RepositoryService.updateRepositoryMetadata(cleanId, {
        indexingStatus: 'failed',
        indexingError: result.error || result.message || 'Indexing failed',
      });
    }

    res.status(200).json({
      status: 'success',
      repositoryId: cleanId,
      indexingStatus: result.status,
      fileCount: result.file_count,
      chunkCount: result.chunk_count,
      message: result.message || 'Indexing completed successfully.',
    });
  } catch (error) {
    console.error('[AI Controller Error - indexRepository]:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    res.status(502).json({
      status: 'error',
      message: errorMessage.includes('ECONNREFUSED')
        ? 'AI service is offline. Please start the Python service on port 8000.'
        : errorMessage,
    });
  }
};

/**
 * Retrieves repository index status.
 * GET /api/repositories/:repositoryId/index-status
 */
export const getIndexStatusController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawId = req.params.repositoryId || req.params.id;
    const repositoryId = Array.isArray(rawId) ? rawId[0] : String(rawId);

    if (!repositoryId || !repositoryId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'Repository ID is required.',
      });
      return;
    }

    const cleanId = repositoryId.trim();
    const repository = await RepositoryService.getRepositoryById(cleanId);
    if (!repository) {
      res.status(404).json({
        status: 'error',
        message: `Repository with ID "${cleanId}" was not found.`,
      });
      return;
    }

    const result = await AIService.getIndexStatus(cleanId);

    // Sync registry metadata if AI service reports updated status/counts
    if (
      result.status !== repository.indexingStatus ||
      (result.status === 'indexed' &&
        (result.chunk_count !== repository.indexedChunkCount ||
          (result.file_count > 0 && result.file_count !== repository.indexedFileCount)))
    ) {
      await RepositoryService.updateRepositoryMetadata(cleanId, {
        indexingStatus: result.status,
        indexedFileCount: result.file_count || repository.indexedFileCount || 0,
        indexedChunkCount: result.chunk_count || 0,
        indexingError: result.error || null,
      });
    }

    res.status(200).json({
      status: 'success',
      repositoryId: cleanId,
      indexingStatus: result.status,
      fileCount: result.file_count,
      chunkCount: result.chunk_count,
      error: result.error || null,
    });
  } catch (error) {
    console.error('[AI Controller Error - getIndexStatus]:', error);
    res.status(502).json({
      status: 'error',
      message: 'Failed to retrieve indexing status from AI service.',
    });
  }
};

/**
 * Clears conversation history for a repository.
 * POST /api/chat/clear or POST /api/repositories/:repositoryId/chat/clear
 */
export const clearChatController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawId = req.body?.repositoryId || req.params?.repositoryId;
    const repositoryId = Array.isArray(rawId) ? rawId[0] : String(rawId || '');

    if (!repositoryId || !repositoryId.trim()) {
      res.status(400).json({
        status: 'error',
        message: 'repositoryId is required to clear conversation history.',
      });
      return;
    }

    const result = await AIService.clearChat(repositoryId.trim());

    res.status(200).json({
      status: 'success',
      repositoryId: repositoryId.trim(),
      message: result.message,
    });
  } catch (error) {
    console.error('[AI Controller Error - clearChat]:', error);
    res.status(502).json({
      status: 'error',
      message: 'Failed to clear conversation history.',
    });
  }
};
