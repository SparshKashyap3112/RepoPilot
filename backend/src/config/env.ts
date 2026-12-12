import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const baseStorageDir = process.env.STORAGE_PATH
  ? path.resolve(process.cwd(), process.env.STORAGE_PATH)
  : path.resolve(process.cwd(), 'storage');

const normalizeServiceUrl = (rawUrl: string | undefined, fallback: string): string => {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.replace(/\/+$/, '');
  // Handle Render `fromService: { property: host }` values
  return `http://${trimmed.replace(/\/+$/, '')}`;
};

const resolveCorsOrigin = (): string | string[] | boolean => {
  const raw = (process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '').trim();
  if (!raw) return 'http://localhost:5173';
  if (raw === '*') return true;
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => (/^https?:\/\//i.test(origin) ? origin.replace(/\/+$/, '') : `https://${origin}`));
  return origins.length === 1 ? origins[0] : origins;
};

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: resolveCorsOrigin(),
  appName: 'RepoPilot API',
  apiVersion: '1.0.0',
  githubToken: process.env.GITHUB_TOKEN || '',
  aiServiceUrl: normalizeServiceUrl(process.env.AI_SERVICE_URL, 'http://127.0.0.1:8000'),
  storage: {
    baseDir: baseStorageDir,
    repositoriesDir: path.join(baseStorageDir, 'repositories'),
    tempDir: path.join(baseStorageDir, 'temp'),
    maxUploadSizeBytes: 100 * 1024 * 1024, // 100 MB
  },
};
