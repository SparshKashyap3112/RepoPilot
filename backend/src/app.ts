import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { config } from './config/env';
import apiRouter from './routes';
import reviewRoutes from './routes/review.routes';
import agentRoutes from './routes/agent.routes';
import testingRoutes from './routes/testing.routes';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';

export const createApp = (): Application => {
  const app: Application = express();

  // Basic middleware
  app.use(cors({
    origin: config.corsOrigin,
    credentials: true
  }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  // Mount API router (/api/...) and direct route aliases
  app.use('/api', apiRouter);
  app.use('/review', reviewRoutes);
  app.use('/agents', agentRoutes);
  app.use('/testing', testingRoutes);
  app.use('/documentation', testingRoutes);

  // Root welcome route
  app.get('/', (_req: Request, res: Response) => {
    res.json({
      name: config.appName,
      version: config.apiVersion,
      healthEndpoint: '/api/health',
      documentation: 'RepoPilot REST API'
    });
  });

  // 404 handler for unknown routes
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      status: 'error',
      statusCode: 404,
      message: `Cannot ${req.method} ${req.originalUrl}`
    });
  });

  // Central error handling
  app.use(errorHandler);

  return app;
};

export const app = createApp();
export default app;

