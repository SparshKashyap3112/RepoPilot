export type RepositoryStatus = 'ready' | 'importing' | 'indexing' | 'failed';
export type IndexingStatus = 'not_indexed' | 'indexing' | 'indexed' | 'failed';
export type ImportSource = 'github' | 'zip';

export interface RepositoryMetadata {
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

export interface GitHubImportRequest {
  url: string;
}

export interface GitHubRepoDetails {
  name: string;
  owner: string;
  description: string | null;
  defaultBranch: string;
  htmlUrl: string;
  isPrivate: boolean;
  sizeKb: number;
}

export interface ArchiveExtractionResult {
  fileCount: number;
  totalSizeBytes: number;
  extractedFiles: string[];
}

