import { apiClient } from './api';
import type { HealthCheckResponse } from '../types/health';

export const healthService = {
  /**
   * Performs health check against the backend REST API
   * GET /api/health
   */
  async checkHealth(): Promise<HealthCheckResponse> {
    return apiClient<HealthCheckResponse>('/api/health', {
      method: 'GET',
    });
  },
};
