import { useState, useEffect, useCallback } from 'react';
import { healthService } from '../services/healthService';
import type { HealthState, HealthCheckResponse } from '../types/health';

export function useHealthCheck(autoRefreshIntervalMs: number = 30000) {
  const [state, setState] = useState<HealthState>({
    data: null,
    status: 'checking',
    latencyMs: null,
    lastChecked: null,
    error: null,
  });

  const checkHealth = useCallback(async () => {
    const startTime = performance.now();
    setState((prev) => ({ ...prev, status: 'checking', error: null }));

    try {
      const data: HealthCheckResponse = await healthService.checkHealth();
      const latencyMs = Math.round(performance.now() - startTime);

      setState({
        data,
        status: data.status === 'ok' ? 'connected' : 'error',
        latencyMs,
        lastChecked: new Date(),
        error: null,
      });
    } catch (err) {
      const latencyMs = Math.round(performance.now() - startTime);
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Unable to connect to RepoPilot backend server';

      setState({
        data: null,
        status: 'disconnected',
        latencyMs,
        lastChecked: new Date(),
        error: errorMessage,
      });
    }
  }, []);

  useEffect(() => {
    checkHealth();

    if (autoRefreshIntervalMs > 0) {
      const timer = setInterval(() => {
        checkHealth();
      }, autoRefreshIntervalMs);

      return () => clearInterval(timer);
    }
  }, [checkHealth, autoRefreshIntervalMs]);

  return {
    ...state,
    refetch: checkHealth,
  };
}
