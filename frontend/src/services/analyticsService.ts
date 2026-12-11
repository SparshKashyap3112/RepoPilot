import { apiClient } from './api';
import type {
  HealthReport,
  TechnicalDebtReport,
  DependencyReport,
  ArchitectureReport,
  EngineeringRecommendation,
  FullAnalyticsData,
} from '../types/analytics';

const API_BASE = '/api/analytics';

export const analyticsService = {
  async getHealth(repositoryId: string): Promise<HealthReport> {
    const json = await apiClient<{ status: string; health: HealthReport }>(
      `${API_BASE}/health`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId }),
      }
    );
    return json.health;
  },

  async getTechDebt(repositoryId: string): Promise<TechnicalDebtReport> {
    const json = await apiClient<{ status: string; tech_debt: TechnicalDebtReport }>(
      `${API_BASE}/tech-debt`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId }),
      }
    );
    return json.tech_debt;
  },

  async getDependencies(repositoryId: string): Promise<DependencyReport> {
    const json = await apiClient<{ status: string; dependencies: DependencyReport }>(
      `${API_BASE}/dependencies`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId }),
      }
    );
    return json.dependencies;
  },

  async getArchitecture(repositoryId: string): Promise<ArchitectureReport> {
    const json = await apiClient<{ status: string; architecture: ArchitectureReport }>(
      `${API_BASE}/architecture`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId }),
      }
    );
    return json.architecture;
  },

  async getRecommendations(repositoryId: string): Promise<EngineeringRecommendation[]> {
    const json = await apiClient<{ status: string; recommendations: EngineeringRecommendation[] }>(
      `${API_BASE}/recommendations`,
      {
        method: 'POST',
        body: JSON.stringify({ repositoryId }),
      }
    );
    return json.recommendations;
  },

  async getFullSuite(repositoryId: string): Promise<FullAnalyticsData> {
    const json = await apiClient<{
      status: string;
      health: HealthReport;
      tech_debt: TechnicalDebtReport;
      dependencies: DependencyReport;
      architecture: ArchitectureReport;
      recommendations: EngineeringRecommendation[];
    }>(`${API_BASE}/full`, {
      method: 'POST',
      body: JSON.stringify({ repositoryId }),
    });
    return {
      health: json.health,
      tech_debt: json.tech_debt,
      dependencies: json.dependencies,
      architecture: json.architecture,
      recommendations: json.recommendations,
    };
  },
};
