import { Router } from 'express';
import {
  reviewDiffController,
  scoreReviewController,
  generatePatchController,
  validatePatchController,
  applyPatchController,
  rollbackPatchController,
} from '../controllers/review.controller';

const router = Router();

// POST /api/review
router.post('/', reviewDiffController);

// POST /api/review/score
router.post('/score', scoreReviewController);

// POST /api/review/patch
router.post('/patch', generatePatchController);

// POST /api/review/validate
router.post('/validate', validatePatchController);

// POST /api/review/apply
router.post('/apply', applyPatchController);

// POST /api/review/rollback
router.post('/rollback', rollbackPatchController);

export default router;

