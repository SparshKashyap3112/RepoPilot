import { Router } from 'express';
import { RepositoryController } from '../controllers/repository.controller';
import { handleZipUpload } from '../middleware/upload';
import {
  indexRepositoryController,
  getIndexStatusController,
  clearChatController,
} from '../controllers/ai.controller';

const router = Router();

// Import public GitHub repository
router.post('/import/github', RepositoryController.importFromGitHub);

// Import repository via ZIP file upload
router.post('/import/upload', handleZipUpload, RepositoryController.importFromZip);

// List all imported repositories
router.get('/', RepositoryController.getAllRepositories);

// Get single repository details
router.get('/:id', RepositoryController.getRepositoryById);

// Delete an imported repository
router.delete('/:id', RepositoryController.deleteRepository);

// Repository AI Indexing & Status
router.post('/:repositoryId/index', indexRepositoryController);
router.get('/:repositoryId/index-status', getIndexStatusController);
router.post('/:repositoryId/chat/clear', clearChatController);

export default router;
