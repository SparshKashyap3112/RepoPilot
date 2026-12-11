export interface SourceCitation {
  filePath: string;
  startLine: number;
  endLine: number;
  relevance: string;
  retrievalTypes?: string[];
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  sources?: SourceCitation[];
  isError?: boolean;
  isStreaming?: boolean;
  promptQuestion?: string;
}

export interface ChatResponse {
  status: string;
  repositoryId: string;
  question: string;
  answer: string;
  sources: SourceCitation[];
}

export type IndexStatus = 'not_indexed' | 'indexing' | 'indexed' | 'failed';

export interface IndexStatusResponse {
  status: string;
  repositoryId: string;
  indexingStatus: IndexStatus;
  fileCount: number;
  chunkCount: number;
  error?: string | null;
  message?: string;
}

