import express, { Application, NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import { config } from './config/env';
import apiRouter from './routes';
import reviewRoutes from './routes/review.routes';
import agentRoutes from './routes/agent.routes';
import testingRoutes from './routes/testing.routes';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';

const resolveFrontendDistDir = (): string | null => {
  const candidates = [
    path.resolve(__dirname, '../../frontend/dist'),
    path.resolve(process.cwd(), '../frontend/dist'),
    path.resolve(process.cwd(), 'frontend/dist'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  return null;
};

export const createApp = (): Application => {
  const app: Application = express();
  const frontendDistDir = resolveFrontendDistDir();

  app.set('trust proxy', 1);

  // Basic middleware
  app.use(cors({
    origin: config.corsOrigin,
    credentials: true
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(requestLogger);

  if (frontendDistDir) {
    app.use(express.static(frontendDistDir, { index: false }));

    // Serve React SPA on browser HTML navigations (including /review, /agents, /testing)
    // before API route aliases so refreshing sub-pages works seamlessly in production.
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === 'GET' &&
        !req.path.startsWith('/api') &&
        Boolean(req.accepts('html')) &&
        !req.path.includes('.')
      ) {
        const isBrowserTopRoute =
          req.path === '/review' ||
          req.path === '/agents' ||
          req.path === '/testing' ||
          req.path === '/documentation' ||
          (!req.path.startsWith('/review/') &&
            !req.path.startsWith('/agents/') &&
            !req.path.startsWith('/testing/') &&
            !req.path.startsWith('/documentation/'));

        if (isBrowserTopRoute) {
          return res.sendFile(path.join(frontendDistDir, 'index.html'));
        }
      }
      return next();
    });
  }

  // Mount API router (/api/...) and direct route aliases
  app.use('/api', apiRouter);
  app.use('/review', reviewRoutes);
  app.use('/agents', agentRoutes);
  app.use('/testing', testingRoutes);
  app.use('/documentation', testingRoutes);

  if (!frontendDistDir) {
    // Root welcome route when running API-only without built frontend
    app.get('/', (_req: Request, res: Response) => {
      res.json({
        name: config.appName,
        version: config.apiVersion,
        healthEndpoint: '/api/health',
        documentation: 'RepoPilot REST API'
      });
    });
  }

  // 404 handler for unknown API routes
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

