
import { Router } from 'express';
import healthRoutes from './health.routes';
import repositoryRoutes from './repository.routes';
import aiRoutes from './ai.routes';
import reviewRoutes from './review.routes';
import agentRoutes from './agent.routes';
import testingRoutes from './testing.routes';
import documentationRoutes from './documentation.routes';
import analyticsRoutes from './analytics.routes';
import graphRoutes from './graph.routes';

const apiRouter = Router();

// Health check: /api/health
apiRouter.use('/health', healthRoutes);

// Repository management: /api/repositories
apiRouter.use('/repositories', repositoryRoutes);

// AI chatbot: /api/chat
apiRouter.use('/chat', aiRoutes);

// AI Code Review & Patch Generation: /api/review
apiRouter.use('/review', reviewRoutes);

// Agentic AI & Autonomous Engineering: /api/agents
apiRouter.use('/agents', agentRoutes);

// Testing & Documentation Intelligence: /api/testing & /api/documentation
apiRouter.use('/testing', testingRoutes);
apiRouter.use('/documentation', documentationRoutes);

// Advanced Engineering Analytics: /api/analytics
apiRouter.use('/analytics', analyticsRoutes);

// Interactive Codebase Dependency Graph Explorer: /api/graph
apiRouter.use('/graph', graphRoutes);

export default apiRouter;
