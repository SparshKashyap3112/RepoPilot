export interface HealthReport {
  health_score: number;
  grade: string;
  status: string;
  summary: {
    total_files: number;
    total_lines: number;
    code_lines: number;
    comment_lines: number;
    blank_lines: number;
    test_files: number;
    doc_files: number;
    comment_to_code_ratio: number;
    test_to_source_ratio: number;
  };
  category_scores: {
    maintainability: number;
    testability: number;
    documentation: number;
    code_simplicity: number;
    security_hygiene: number;
  };
  languages: Record<string, number>;
  highlights: Array<{ type: 'warning' | 'positive' | 'info'; title: string; message: string }>;
}

export interface TechnicalDebtReport {
  total_debt_items: number;
  estimated_effort_hours: number;
  maintainability_index: number;
  debt_rating: string;
  severity_breakdown: {
    high: number;
    medium: number;
    low: number;
  };
  summary: {
    files_scanned: number;
    code_lines_analyzed: number;
    debt_density_per_100_loc: number;
  };
  items: Array<{
    file: string;
    line: number;
    type: string;
    severity: 'High' | 'Medium' | 'Low';
    message: string;
    remediation: string;
  }>;
}

export interface DependencyItem {
  name: string;
  version_spec: string;
  ecosystem: string;
  category: string;
  manifest: string;
  is_unpinned: boolean;
}

export interface DependencyReport {
  total_dependencies: number;
  production_dependencies: number;
  development_dependencies: number;
  unpinned_dependencies: number;
  hygiene_score: number;
  ecosystems: string[];
  manifest_files: string[];
  dependencies: DependencyItem[];
}

export interface ArchitectureLayer {
  name: string;
  role: string;
  technologies: string[];
  sample_files: string[];
}

export interface ArchitectureReport {
  architectural_pattern: string;
  layers: ArchitectureLayer[];
  tech_stack: Record<string, string[]>;
  entrypoints: string[];
  mermaid_diagram: string;
  modularity_rating: string;
}

export interface EngineeringRecommendation {
  id: string;
  title: string;
  category: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  impact: string;
  effort: string;
  description: string;
  action_steps: string[];
  code_example?: string;
}

export interface FullAnalyticsData {
  health: HealthReport;
  tech_debt: TechnicalDebtReport;
  dependencies: DependencyReport;
  architecture: ArchitectureReport;
  recommendations: EngineeringRecommendation[];
}

