import { apiClient } from './api';
import type { Repository } from '../types/repository';

export const repositoryService = {
  /**
   * Retrieves all imported repositories.
   */
  async getRepositories(): Promise<Repository[]> {
    return apiClient<Repository[]>('/api/repositories', {
      method: 'GET',
    });
  },

  /**
   * Retrieves single repository metadata.
   */
  async getRepositoryById(id: string): Promise<Repository> {
    return apiClient<Repository>(`/api/repositories/${encodeURIComponent(id)}`, {
      method: 'GET',
    });
  },

  /**
   * Imports a public GitHub repository.
   */
  async importFromGitHub(url: string): Promise<Repository> {
    return apiClient<Repository>('/api/repositories/import/github', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  /**
   * Uploads and extracts a ZIP archive repository.
   */
  async importFromZip(file: File, customName?: string): Promise<Repository> {
    const formData = new FormData();
    formData.append('file', file);
    if (customName && customName.trim()) {
      formData.append('name', customName.trim());
    }

    return apiClient<Repository>('/api/repositories/import/upload', {
      method: 'POST',
      body: formData,
    });
  },

  /**
   * Deletes an imported repository.
   */
  async deleteRepository(id: string): Promise<{ status: string; message: string; id: string }> {
    return apiClient<{ status: string; message: string; id: string }>(
      `/api/repositories/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
  },
};

