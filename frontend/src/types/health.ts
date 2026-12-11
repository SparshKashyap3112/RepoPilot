export interface SystemMetrics {
  platform: string;
  nodeVersion: string;
  memoryUsageMB: {
    rss: number;
    heapTotal: number;
    heapUsed: number;
  };
}

export interface HealthCheckResponse {
  status: 'ok' | 'degraded' | 'error';
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  system: SystemMetrics;
}

export type ConnectionStatus = 'checking' | 'connected' | 'error' | 'disconnected';

export interface HealthState {
  data: HealthCheckResponse | null;
  status: ConnectionStatus;
  latencyMs: number | null;
  lastChecked: Date | null;
  error: string | null;
}

