import { Router } from 'express';
import { generateDocumentationController } from '../controllers/testing.controller';

const router = Router();

// POST /api/documentation/generate
router.post('/generate', generateDocumentationController);

export default router;

