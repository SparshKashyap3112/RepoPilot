export type RepositoryStatus = 'ready' | 'importing' | 'indexing' | 'failed';
export type IndexingStatus = 'not_indexed' | 'indexing' | 'indexed' | 'failed';
export type ImportSource = 'github' | 'zip';

export interface Repository {
  id: string;
  name: string;
  owner: string;
  githubUrl: string | null;
  description: string | null;
  defaultBranch: string;
  importSource: ImportSource;
  importedAt: string;
  storagePath: string;
  status: RepositoryStatus;
  fileCount: number;
  totalSizeBytes: number;
  indexingStatus?: IndexingStatus;
  indexedFileCount?: number;
  indexedChunkCount?: number;
  lastIndexedAt?: string | null;
  indexingError?: string | null;
}

export interface ImportGitHubPayload {
  url: string;
}

