import { apiClient } from './api';
import type {
  GraphDataResponse,
  TracePathResult,
  ImpactResult,
} from '../types/graph';

const API_BASE = '/api/graph';

export const graphService = {
  async getGraphData(
    repositoryId: string,
    includeExternal: boolean = false,
    maxNodes: number = 500
  ): Promise<GraphDataResponse> {
    return apiClient<GraphDataResponse>(`${API_BASE}/data`, {
      method: 'POST',
      body: JSON.stringify({ repositoryId, includeExternal, maxNodes }),
    });
  },

  async tracePath(
    repositoryId: string,
    sourceId: string,
    targetId: string
  ): Promise<TracePathResult> {
    const json = await apiClient<{ status: string; trace: TracePathResult }>(
      `${API_BASE}/trace`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId, sourceId, targetId }),
      }
    );
    return json.trace;
  },

  async calculateImpact(
    repositoryId: string,
    targetFileId: string,
    maxDepth: number = 5
  ): Promise<ImpactResult> {
    const json = await apiClient<{ status: string; impact: ImpactResult }>(
      `${API_BASE}/impact`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId, targetFileId, maxDepth }),
      }
    );
    return json.impact;
  },
};
