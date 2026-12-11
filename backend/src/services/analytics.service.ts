import { config } from '../config/env';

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
  highlights: Array<{ type: string; title: string; message: string }>;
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
    severity: string;
    message: string;
    remediation: string;
  }>;
}

export interface DependencyReport {
  total_dependencies: number;
  production_dependencies: number;
  development_dependencies: number;
  unpinned_dependencies: number;
  hygiene_score: number;
  ecosystems: string[];
  manifest_files: string[];
  dependencies: Array<{
    name: string;
    version_spec: string;
    ecosystem: string;
    category: string;
    manifest: string;
    is_unpinned: boolean;
  }>;
}

export interface ArchitectureReport {
  architectural_pattern: string;
  layers: Array<{
    name: string;
    role: string;
    technologies: string[];
    sample_files: string[];
  }>;
  tech_stack: Record<string, string[]>;
  entrypoints: string[];
  mermaid_diagram: string;
  modularity_rating: string;
}

export interface EngineeringRecommendation {
  id: string;
  title: string;
  category: string;
  priority: string;
  impact: string;
  effort: string;
  description: string;
  action_steps: string[];
  code_example?: string;
}

export interface FullAnalyticsReport {
  status: string;
  repositoryId: string;
  health: HealthReport;
  tech_debt: TechnicalDebtReport;
  dependencies: DependencyReport;
  architecture: ArchitectureReport;
  recommendations: EngineeringRecommendation[];
}

export class AnalyticsService {
  private static get baseUrl(): string {
    return (config.aiServiceUrl || 'http://127.0.0.1:8000').replace(/\/+$/, '');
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

  public static async getHealth(repositoryId: string): Promise<{ status: string; health: HealthReport }> {
    return this.request<{ status: string; health: HealthReport }>('/analytics/health', { repositoryId });
  }

  public static async getTechnicalDebt(repositoryId: string): Promise<{ status: string; tech_debt: TechnicalDebtReport }> {
    return this.request<{ status: string; tech_debt: TechnicalDebtReport }>('/analytics/tech-debt', { repositoryId });
  }

  public static async getDependencies(repositoryId: string): Promise<{ status: string; dependencies: DependencyReport }> {
    return this.request<{ status: string; dependencies: DependencyReport }>('/analytics/dependencies', { repositoryId });
  }

  public static async getArchitecture(repositoryId: string): Promise<{ status: string; architecture: ArchitectureReport }> {
    return this.request<{ status: string; architecture: ArchitectureReport }>('/analytics/architecture', { repositoryId });
  }

  public static async getRecommendations(repositoryId: string): Promise<{ status: string; recommendations: EngineeringRecommendation[] }> {
    return this.request<{ status: string; recommendations: EngineeringRecommendation[] }>('/analytics/recommendations', { repositoryId });
  }

  public static async getFullSuite(repositoryId: string): Promise<FullAnalyticsReport> {
    return this.request<FullAnalyticsReport>('/analytics/full', { repositoryId }, 60000);
  }
}

