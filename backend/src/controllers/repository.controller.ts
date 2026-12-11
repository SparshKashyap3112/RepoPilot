import { Request, Response, NextFunction } from 'express';
import { RepositoryService } from '../services/repository.service';
import { deleteRepositoryIndex } from '../services/ai.service';

export class RepositoryController {
  /**
   * POST /api/repositories/import/github
   * Imports a public repository from GitHub.
   */
  public static async importFromGitHub(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { url } = req.body;

      if (!url || typeof url !== 'string' || url.trim().length === 0) {
        res.status(400).json({
          status: 'error',
          statusCode: 400,
          message: 'GitHub repository URL is required in request body (e.g. { "url": "https://github.com/owner/repo" })',
        });
        return;
      }

      const repository = await RepositoryService.importFromGitHub(url);
      res.status(201).json(repository);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/repositories/import/upload
   * Uploads and extracts a ZIP archive repository.
   */
  public static async importFromZip(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          status: 'error',
          statusCode: 400,
          message: 'No ZIP file provided. Please attach a .zip file in multipart form-data under field name "file".',
        });
        return;
      }

      const customName = typeof req.body?.name === 'string' ? req.body.name : undefined;
      const repository = await RepositoryService.importFromZip(
        req.file.buffer,
        req.file.originalname,
        customName
      );

      res.status(201).json(repository);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/repositories
   * Retrieves all imported repositories.
   */
  public static async getAllRepositories(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const repositories = await RepositoryService.getAllRepositories();
      res.status(200).json(repositories);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/repositories/:id
   * Retrieves details of a specific repository.
   */
  public static async getRepositoryById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : String(rawId);

      const repository = await RepositoryService.getRepositoryById(id);

      if (!repository) {
        res.status(404).json({
          status: 'error',
          statusCode: 404,
          message: `Repository with ID "${id}" was not found.`,
        });
        return;
      }

      res.status(200).json(repository);
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/repositories/:id
   * Deletes a repository and cleans up its storage files.
   */
  public static async deleteRepository(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : String(rawId);

      const deleted = await RepositoryService.deleteRepository(id);

      if (!deleted) {
        res.status(404).json({
          status: 'error',
          statusCode: 404,
          message: `Repository with ID "${id}" was not found.`,
        });
        return;
      }

      // Clean up vector database index in AI service
      await deleteRepositoryIndex(id);

      res.status(200).json({
        status: 'success',
        statusCode: 200,
        message: `Repository "${id}" has been deleted successfully.`,
        id,
      });
    } catch (error) {
      next(error);
    }
  }
}
