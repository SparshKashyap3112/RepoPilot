import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const baseStorageDir = process.env.STORAGE_PATH
  ? path.resolve(process.cwd(), process.env.STORAGE_PATH)
  : path.resolve(process.cwd(), 'storage');

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  appName: 'RepoPilot API',
  apiVersion: '1.0.0',
  githubToken: process.env.GITHUB_TOKEN || '',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  storage: {
    baseDir: baseStorageDir,
    repositoriesDir: path.join(baseStorageDir, 'repositories'),
    tempDir: path.join(baseStorageDir, 'temp'),
    maxUploadSizeBytes: 100 * 1024 * 1024, // 100 MB
  },
};
