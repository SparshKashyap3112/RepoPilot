import { config } from '../config/env';

export interface GraphNode {
  id: string;
  label: string;
  name: string;
  path: string;
  extension: string;
  type: 'file' | 'package';
  community: string;
  community_id: string;
  color: string;
  border_color: string;
  size: number;
  lines: number;
  size_bytes: number;
  in_degree: number;
  out_degree: number;
  total_degree: number;
  is_circular?: boolean;
  internal_dependencies: string[];
  external_dependencies: string[];
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'internal' | 'external';
  weight: number;
  is_circular?: boolean;
}

export interface CommunityInfo {
  id: string;
  name: string;
  file_count: number;
  files: string[];
  color: string;
  border_color: string;
}

export interface GraphSummary {
  total_nodes: number;
  file_nodes: number;
  external_packages_count: number;
  total_edges: number;
  internal_edges_count: number;
  communities_count: number;
  circular_dependencies_count: number;
  isolated_files_count: number;
  density: number;
}

export interface TopCoupledModule {
  id: string;
  name: string;
  path: string;
  community: string;
  afferent_coupling: number;
  efferent_coupling: number;
  total_degree: number;
  instability: number;
  status: string;
}

export interface GraphAnalytics {
  density: number;
  circular_dependencies: string[][];
  circular_count: number;
  circular_nodes: string[];
  isolated_nodes: Array<{
    id: string;
    name: string;
    path: string;
    community: string;
    lines: number;
  }>;
  isolated_count: number;
  top_coupled_modules: TopCoupledModule[];
}

export interface GraphDataResponse {
  status: string;
  repositoryId: string;
  summary: GraphSummary;
  nodes: GraphNode[];
  edges: GraphEdge[];
  elements: Array<{
    group: 'nodes' | 'edges';
    data: Record<string, unknown>;
  }>;
  communities: Record<string, CommunityInfo>;
  analytics: GraphAnalytics;
}

export interface TracePathResponse {
  status: string;
  repositoryId: string;
  trace: {
    found: boolean;
    hops: number;
    path_nodes: string[];
    path_edges: string[];
    steps: Array<{
      from_id: string;
      from_name: string;
      to_id: string;
      to_name: string;
      relation: string;
      edge_id: string;
    }>;
    source?: GraphNode;
    target?: GraphNode;
    message?: string;
    error?: string;
  };
}

export interface ImpactResponse {
  status: string;
  repositoryId: string;
  impact: {
    target: {
      id: string;
      name: string;
      community: string;
    };
    blast_radius_percent: number;
    total_affected_count: number;
    direct_dependents_count: number;
    indirect_dependents_count: number;
    direct_dependents: string[];
    indirect_dependents: string[];
    impact_levels: Record<string, string[]>;
  };
}

export class GraphService {
  private static get baseUrl(): string {
    return config.aiServiceUrl || 'http://127.0.0.1:8000';
  }

  private static async request<T>(
    endpoint: string,
    payload: Record<string, unknown>,
    timeoutMs: number = 30000
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const errorDetail =
          data && typeof data === 'object' && 'detail' in data
            ? (data as { detail: string }).detail
            : `AI service returned error status ${response.status}`;
        throw new Error(errorDetail);
      }

      return data as T;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Request to AI service timed out after ${timeoutMs}ms.`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public static async getGraphData(
    repositoryId: string,
    includeExternal: boolean = false,
    maxNodes: number = 500
  ): Promise<GraphDataResponse> {
    return this.request<GraphDataResponse>('/graph/data', {
      repositoryId,
      includeExternal,
      maxNodes,
    });
  }

  public static async tracePath(
    repositoryId: string,
    sourceId: string,
    targetId: string
  ): Promise<TracePathResponse> {
    return this.request<TracePathResponse>('/graph/trace', {
      repositoryId,
      sourceId,
      targetId,
    });
  }

  public static async calculateImpact(
    repositoryId: string,
    targetFileId: string,
    maxDepth: number = 5
  ): Promise<ImpactResponse> {
    return this.request<ImpactResponse>('/graph/impact', {
      repositoryId,
      targetFileId,
      maxDepth,
    });
  }
}

