import os from 'os';
import { config } from '../config/env';

export interface HealthCheckResponse {
  status: 'ok' | 'degraded' | 'error';
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  system: {
    platform: string;
    nodeVersion: string;
    memoryUsageMB: {
      rss: number;
      heapTotal: number;
      heapUsed: number;
    };
  };
}

export class HealthService {
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
  }

  public getHealth(): HealthCheckResponse {
    const memory = process.memoryUsage();
    const toMB = (bytes: number) => Math.round((bytes / 1024 / 1024) * 100) / 100;

    return {
      status: 'ok',
      service: config.appName,
      version: config.apiVersion,
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
      system: {
        platform: `${os.type()} ${os.arch()}`,
        nodeVersion: process.version,
        memoryUsageMB: {
          rss: toMB(memory.rss),
          heapTotal: toMB(memory.heapTotal),
          heapUsed: toMB(memory.heapUsed)
        }
      }
    };
  }
}

export const healthService = new HealthService();

