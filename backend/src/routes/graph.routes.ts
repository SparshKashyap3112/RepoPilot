import { Router } from 'express';
import { GraphController } from '../controllers/graph.controller';

const router = Router();

// POST /api/graph/data or GET /api/graph/data
router.post('/data', GraphController.getGraphData);
router.get('/data', GraphController.getGraphData);

// POST /api/graph/trace or GET /api/graph/trace
router.post('/trace', GraphController.tracePath);
router.get('/trace', GraphController.tracePath);

// POST /api/graph/impact or GET /api/graph/impact
router.post('/impact', GraphController.calculateImpact);
router.get('/impact', GraphController.calculateImpact);

export default router;

