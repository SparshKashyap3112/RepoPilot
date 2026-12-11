import { apiClient } from './api';
import type { ChatResponse, IndexStatusResponse } from '../types/chat';

export const chatService = {
  /**
   * Sends a question to the repository-specific AI assistant.
   */
  async sendChatMessage(
    repositoryId: string,
    question: string
  ): Promise<ChatResponse> {
    return apiClient<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        repositoryId,
        question,
      }),
    });
  },

  /**
   * Triggers indexing or re-indexing for a repository.
   */
  async indexRepository(
    repositoryId: string,
    force: boolean = false
  ): Promise<IndexStatusResponse> {
    return apiClient<IndexStatusResponse>(
      `/api/repositories/${encodeURIComponent(repositoryId)}/index`,
      {
        method: 'POST',
        body: JSON.stringify({ force }),
      }
    );
  },

  /**
   * Checks the indexing status of a repository.
   */
  async getIndexStatus(repositoryId: string): Promise<IndexStatusResponse> {
    return apiClient<IndexStatusResponse>(
      `/api/repositories/${encodeURIComponent(repositoryId)}/index-status`,
      {
        method: 'GET',
      }
    );
  },

  /**
   * Clears the chat conversation history for a repository.
   */
  async clearConversation(
    repositoryId: string
  ): Promise<{ status: string; message: string }> {
    return apiClient<{ status: string; message: string }>('/api/chat/clear', {
      method: 'POST',
      body: JSON.stringify({ repositoryId }),
    });
  },
};

// Backwards-compatible export
export const sendChatMessage = chatService.sendChatMessage.bind(chatService);
