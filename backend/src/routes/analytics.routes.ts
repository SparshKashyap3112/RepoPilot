import { Router } from 'express';
import {
  getHealthController,
  getTechDebtController,
  getDependenciesController,
  getArchitectureController,
  getRecommendationsController,
  getFullSuiteController,
} from '../controllers/analytics.controller';

const router = Router();

// POST /api/analytics/health and GET /api/analytics/:repositoryId/health
router.post('/health', getHealthController);
router.get('/:repositoryId/health', getHealthController);

// POST /api/analytics/tech-debt and GET /api/analytics/:repositoryId/tech-debt
router.post('/tech-debt', getTechDebtController);
router.get('/:repositoryId/tech-debt', getTechDebtController);

// POST /api/analytics/dependencies and GET /api/analytics/:repositoryId/dependencies
router.post('/dependencies', getDependenciesController);
router.get('/:repositoryId/dependencies', getDependenciesController);

// POST /api/analytics/architecture and GET /api/analytics/:repositoryId/architecture
router.post('/architecture', getArchitectureController);
router.get('/:repositoryId/architecture', getArchitectureController);

// POST /api/analytics/recommendations and GET /api/analytics/:repositoryId/recommendations
router.post('/recommendations', getRecommendationsController);
router.get('/:repositoryId/recommendations', getRecommendationsController);

// POST /api/analytics/full and GET /api/analytics/:repositoryId/full
router.post('/full', getFullSuiteController);
router.get('/:repositoryId/full', getFullSuiteController);

export default router;

