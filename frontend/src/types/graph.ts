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
    data: Record<string, any>;
  }>;
  communities: Record<string, CommunityInfo>;
  analytics: GraphAnalytics;
}

export interface TraceStep {
  from_id: string;
  from_name: string;
  to_id: string;
  to_name: string;
  relation: string;
  edge_id: string;
}

export interface TracePathResult {
  found: boolean;
  hops: number;
  path_nodes: string[];
  path_edges: string[];
  steps: TraceStep[];
  source?: GraphNode;
  target?: GraphNode;
  message?: string;
  error?: string;
}

export interface ImpactResult {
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
}

