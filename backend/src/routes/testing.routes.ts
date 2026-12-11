import { Router } from 'express';
import {
  runTestsController,
  generateTestsController,
  generateDocumentationController,
} from '../controllers/testing.controller';

const router = Router();

// POST /api/testing/run
router.post('/run', runTestsController);

// POST /api/testing/generate
router.post('/generate', generateTestsController);

// POST /api/testing/documentation (and /api/documentation/generate)
router.post('/documentation', generateDocumentationController);

export default router;

