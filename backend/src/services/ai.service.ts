import { config } from '../config/env';

export interface SourceReference {
  filePath: string;
  startLine: number;
  endLine: number;
  relevance: string;
  retrievalTypes?: string[];
  snippet?: string;
}

export interface AIChatResponse {
  status: string;
  repositoryId: string;
  question: string;
  answer: string;
  sources: SourceReference[];
}

export interface IndexResponse {
  status: 'indexed' | 'indexing' | 'not_indexed' | 'failed';
  repository_id: string;
  file_count: number;
  chunk_count: number;
  error?: string | null;
  message?: string;
}

export class AIService {
  private static getBaseUrl(): string {
    return config.aiServiceUrl.replace(/\/+$/, '');
  }

  /**
   * Forwards a chat question to the Python FastAPI AI service.
   */
  public static async askAI(
    repositoryId: string,
    question: string
  ): Promise<AIChatResponse> {
    const url = `${this.getBaseUrl()}/chat`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryId,
          question,
        }),
      });

      if (!response.ok) {
        let errorDetail = `AI service returned HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson.detail) errorDetail = errJson.detail;
        } catch {
          const text = await response.text();
          if (text) errorDetail = text;
        }
        throw new Error(errorDetail);
      }

      return (await response.json()) as AIChatResponse;
    } catch (error) {
      console.error(`[AIService] Failed to communicate with AI service at ${url}:`, error);
      throw error;
    }
  }

  /**
   * Triggers indexing or re-indexing for a repository.
   */
  public static async indexRepository(
    repositoryId: string,
    force: boolean = false
  ): Promise<IndexResponse> {
    const url = `${this.getBaseUrl()}/index`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryId,
          force,
        }),
      });

      if (!response.ok) {
        let errorDetail = `Indexing failed (HTTP ${response.status})`;
        try {
          const errJson = await response.json();
          if (errJson.detail) errorDetail = errJson.detail;
        } catch {
          const text = await response.text();
          if (text) errorDetail = text;
        }
        throw new Error(errorDetail);
      }

      return (await response.json()) as IndexResponse;
    } catch (error) {
      console.error(`[AIService] Indexing request failed for ${repositoryId}:`, error);
      throw error;
    }
  }

  /**
   * Retrieves the current indexing status and file/chunk counts.
   */
  public static async getIndexStatus(repositoryId: string): Promise<IndexResponse> {
    const url = `${this.getBaseUrl()}/index-status/${encodeURIComponent(repositoryId)}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        let errorDetail = `Status check failed (HTTP ${response.status})`;
        try {
          const errJson = await response.json();
          if (errJson.detail) errorDetail = errJson.detail;
        } catch {
          const text = await response.text();
          if (text) errorDetail = text;
        }
        throw new Error(errorDetail);
      }

      return (await response.json()) as IndexResponse;
    } catch (error) {
      console.error(`[AIService] Index status request failed for ${repositoryId}:`, error);
      throw error;
    }
  }

  /**
   * Clears conversation history for a repository.
   */
  public static async clearChat(repositoryId: string): Promise<{ status: string; message: string }> {
    const url = `${this.getBaseUrl()}/clear`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryId,
        }),
      });

      if (!response.ok) {
        throw new Error(`Clear chat failed (HTTP ${response.status})`);
      }

      return (await response.json()) as { status: string; message: string };
    } catch (error) {
      console.error(`[AIService] Clear chat failed for ${repositoryId}:`, error);
      throw error;
    }
  }

  /**
   * Notifies AI service to delete vector store and cache for a repository.
   */
  public static async deleteRepositoryIndex(repositoryId: string): Promise<void> {
    const url = `${this.getBaseUrl()}/repositories/${encodeURIComponent(repositoryId)}`;

    try {
      const response = await fetch(url, {
        method: 'DELETE',
      });
      if (!response.ok) {
        console.warn(`[AIService] Notice: Vector store cleanup returned status ${response.status}`);
      }
    } catch (error) {
      console.warn(`[AIService] Could not notify AI service of repo deletion (is AI service running?):`, error);
    }
  }
}

// Named function exports for backwards compatibility
export const askAI = AIService.askAI.bind(AIService);
export const indexRepository = AIService.indexRepository.bind(AIService);
export const getIndexStatus = AIService.getIndexStatus.bind(AIService);
export const clearChat = AIService.clearChat.bind(AIService);
export const deleteRepositoryIndex = AIService.deleteRepositoryIndex.bind(AIService);
