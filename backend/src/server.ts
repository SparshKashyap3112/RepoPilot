import http from 'http';
import app from './app';
import { config } from './config/env';

const server = http.createServer(app);

server.listen(config.port, () => {
  console.log(`[RepoPilot Backend] Server running on http://localhost:${config.port}`);
  console.log(`[RepoPilot Backend] Health check available at http://localhost:${config.port}/api/health`);
  console.log(`[RepoPilot Backend] Allowed CORS origin: ${config.corsOrigin}`);
});

const gracefulShutdown = (signal: string) => {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('[RepoPilot Backend] HTTP server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

