import http from 'http';
import app from './app';
import { config } from './config/env';

const server = http.createServer(app);

server.listen(config.port, '0.0.0.0', () => {
  console.log(`[RepoPilot Backend] Server running on http://0.0.0.0:${config.port}`);
  console.log(`[RepoPilot Backend] Health check available at http://0.0.0.0:${config.port}/api/health`);
  console.log(`[RepoPilot Backend] Allowed CORS origin: ${JSON.stringify(config.corsOrigin)}`);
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

