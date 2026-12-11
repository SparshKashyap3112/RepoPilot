import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { config } from '../config/env';
import { ArchiveService } from './archive.service';
import { GitHubService } from './github.service';
import { HttpError } from '../middleware/errorHandler';
import {
  RepositoryMetadata,
  RepositoryStatus,
} from '../types/repository.types';

export class RepositoryService {
  private static readonly REPO_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

  /**
   * Normalizes metadata read from disk to guarantee consistent lifecycle fields.
   */
  private static normalizeMetadata(raw: RepositoryMetadata): RepositoryMetadata {
    return {
      ...raw,
      indexingStatus: raw.indexingStatus || 'not_indexed',
      indexedFileCount: typeof raw.indexedFileCount === 'number' ? raw.indexedFileCount : 0,
      indexedChunkCount: typeof raw.indexedChunkCount === 'number' ? raw.indexedChunkCount : 0,
      lastIndexedAt: raw.lastIndexedAt ?? null,
      indexingError: raw.indexingError ?? null,
    };
  }

  /**
   * Initializes the repository storage directories.
   */
  public static async ensureStorageDirectories(): Promise<void> {
    await fs.promises.mkdir(config.storage.repositoriesDir, { recursive: true });
    await fs.promises.mkdir(config.storage.tempDir, { recursive: true });
  }

  /**
   * Validates repository ID to prevent any path traversal attempts.
   */
  public static validateRepoId(id: string): string {
    if (!id || typeof id !== 'string') {
      throw new Error('Invalid repository ID');
    }
    const cleanId = id.trim();
    if (!this.REPO_ID_REGEX.test(cleanId) || cleanId === '.' || cleanId === '..') {
      throw new Error('Repository ID contains invalid characters');
    }
    return cleanId;
  }

  /**
   * Retrieves path to a repository folder and ensures it stays strictly within the storage directory.
   */
  private static getRepoDirPath(repoId: string): string {
    const validatedId = this.validateRepoId(repoId);
    const repoDir = path.resolve(config.storage.repositoriesDir, validatedId);

    if (!repoDir.startsWith(path.resolve(config.storage.repositoriesDir) + path.sep)) {
      throw new Error('Path traversal violation detected in repository directory path');
    }

    return repoDir;
  }

  /**
   * Imports a public GitHub repository using its URL.
   */
  public static async importFromGitHub(url: string): Promise<RepositoryMetadata> {
    await this.ensureStorageDirectories();

    console.log(`[RepositoryService] Starting GitHub import for URL: "${url}"`);
    const { owner, repo } = GitHubService.parseGitHubUrl(url);

    // Fetch repository metadata from GitHub API
    const repoDetails = await GitHubService.fetchRepoDetails(owner, repo);
    console.log(`[RepositoryService] GitHub metadata resolved for ${repoDetails.owner}/${repoDetails.name}`);

    // Prevent duplicate imports of the same GitHub repository
    const existingRepos = await this.getAllRepositories();
    const duplicate = existingRepos.find(
      (existing) =>
        existing.importSource === 'github' &&
        ((existing.githubUrl && existing.githubUrl.toLowerCase() === repoDetails.htmlUrl.toLowerCase()) ||
          (existing.owner.toLowerCase() === repoDetails.owner.toLowerCase() &&
            existing.name.toLowerCase() === repoDetails.name.toLowerCase()))
    );

    if (duplicate) {
      throw new HttpError(
        `Repository "${repoDetails.owner}/${repoDetails.name}" is already imported (ID: ${duplicate.id}). Delete it first or re-index the existing workspace.`,
        409
      );
    }

    // Generate unique repository ID
    const repoId = `repo_${crypto.randomUUID().replace(/-/g, '')}`;
    const repoDir = this.getRepoDirPath(repoId);
    const sourceDir = path.join(repoDir, 'source');
    const metadataPath = path.join(repoDir, 'metadata.json');

    await fs.promises.mkdir(sourceDir, { recursive: true });

    let status: RepositoryStatus = 'importing';
    let fileCount = 0;
    let totalSizeBytes = 0;

    try {
      // Download repository ZIP archive
      const zipBuffer = await GitHubService.downloadArchive(
        repoDetails.owner,
        repoDetails.name,
        repoDetails.defaultBranch
      );

      console.log(`[RepositoryService] Archive downloaded (${(zipBuffer.length / 1024 / 1024).toFixed(2)} MB). Extracting...`);

      // Safely extract archive contents
      const extraction = await ArchiveService.extractZipSafely(zipBuffer, sourceDir);
      fileCount = extraction.fileCount;
      totalSizeBytes = extraction.totalSizeBytes;
      status = 'ready';

      console.log(`[RepositoryService] Successfully extracted ${fileCount} files (${(totalSizeBytes / 1024).toFixed(1)} KB)`);
    } catch (err) {
      console.error(`[RepositoryService] GitHub import failed:`, err);
      // Clean up failed extraction directory
      await fs.promises.rm(repoDir, { recursive: true, force: true }).catch(() => {});
      throw new Error(`Failed to import GitHub repository: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Save metadata
    const metadata: RepositoryMetadata = {
      id: repoId,
      name: repoDetails.name,
      owner: repoDetails.owner,
      githubUrl: repoDetails.htmlUrl,
      description: repoDetails.description,
      defaultBranch: repoDetails.defaultBranch,
      importSource: 'github',
      importedAt: new Date().toISOString(),
      storagePath: path.relative(process.cwd(), repoDir),
      status,
      fileCount,
      totalSizeBytes,
      indexingStatus: 'not_indexed',
      indexedFileCount: 0,
      indexedChunkCount: 0,
      lastIndexedAt: null,
      indexingError: null,
    };

    await fs.promises.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
    console.log(`[RepositoryService] Saved repository metadata at ${metadataPath}`);

    return metadata;
  }

  /**
   * Imports a repository from an uploaded ZIP archive file.
   */
  public static async importFromZip(
    zipBuffer: Buffer,
    originalFilename: string,
    customName?: string
  ): Promise<RepositoryMetadata> {
    await this.ensureStorageDirectories();

    if (!zipBuffer || zipBuffer.length === 0) {
      throw new Error('ZIP archive file is empty');
    }

    // Derive repository name
    const cleanBaseName = originalFilename.replace(/\.zip$/i, '').trim();
    const finalRepoName = (customName && customName.trim().length > 0 ? customName.trim() : cleanBaseName) || 'uploaded-repository';

    // Generate unique repository ID
    const repoId = `repo_${crypto.randomUUID().replace(/-/g, '')}`;
    const repoDir = this.getRepoDirPath(repoId);
    const sourceDir = path.join(repoDir, 'source');
    const metadataPath = path.join(repoDir, 'metadata.json');

    await fs.promises.mkdir(sourceDir, { recursive: true });

    console.log(`[RepositoryService] Starting ZIP import: "${originalFilename}" (${(zipBuffer.length / 1024 / 1024).toFixed(2)} MB)`);

    let fileCount = 0;
    let totalSizeBytes = 0;
    let status: RepositoryStatus = 'importing';

    try {
      const extraction = await ArchiveService.extractZipSafely(zipBuffer, sourceDir);
      fileCount = extraction.fileCount;
      totalSizeBytes = extraction.totalSizeBytes;
      status = 'ready';

      console.log(`[RepositoryService] Successfully extracted ${fileCount} files from ZIP`);
    } catch (err) {
      console.error(`[RepositoryService] ZIP extraction failed:`, err);
      await fs.promises.rm(repoDir, { recursive: true, force: true }).catch(() => {});
      throw new Error(`Failed to extract ZIP archive: ${err instanceof Error ? err.message : String(err)}`);
    }

    const metadata: RepositoryMetadata = {
      id: repoId,
      name: finalRepoName,
      owner: 'local',
      githubUrl: null,
      description: `Uploaded from archive: ${originalFilename}`,
      defaultBranch: 'main',
      importSource: 'zip',
      importedAt: new Date().toISOString(),
      storagePath: path.relative(process.cwd(), repoDir),
      status,
      fileCount,
      totalSizeBytes,
      indexingStatus: 'not_indexed',
      indexedFileCount: 0,
      indexedChunkCount: 0,
      lastIndexedAt: null,
      indexingError: null,
    };

    await fs.promises.writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
    console.log(`[RepositoryService] Saved ZIP repository metadata at ${metadataPath}`);

    return metadata;
  }

  /**
   * Retrieves all imported repositories.
   */
  public static async getAllRepositories(): Promise<RepositoryMetadata[]> {
    await this.ensureStorageDirectories();

    const entries = await fs.promises.readdir(config.storage.repositoriesDir, { withFileTypes: true });
    const repositories: RepositoryMetadata[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const metadataPath = path.join(config.storage.repositoriesDir, entry.name, 'metadata.json');
      try {
        if (fs.existsSync(metadataPath)) {
          const raw = await fs.promises.readFile(metadataPath, 'utf-8');
          const data = JSON.parse(raw) as RepositoryMetadata;
          repositories.push(this.normalizeMetadata(data));
        }
      } catch (err) {
        console.warn(`[RepositoryService] Could not parse metadata for repo "${entry.name}":`, err);
      }
    }

    // Sort descending by imported timestamp
    repositories.sort((a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime());

    return repositories;
  }

  /**
   * Retrieves single repository metadata by ID.
   */
  public static async getRepositoryById(id: string): Promise<RepositoryMetadata | null> {
    await this.ensureStorageDirectories();

    const repoDir = this.getRepoDirPath(id);
    const metadataPath = path.join(repoDir, 'metadata.json');

    if (!fs.existsSync(metadataPath)) {
      return null;
    }

    try {
      const raw = await fs.promises.readFile(metadataPath, 'utf-8');
      return this.normalizeMetadata(JSON.parse(raw) as RepositoryMetadata);
    } catch {
      return null;
    }
  }

  /**
   * Updates persisted repository metadata fields atomically.
   */
  public static async updateRepositoryMetadata(
    id: string,
    patch: Partial<RepositoryMetadata>
  ): Promise<RepositoryMetadata | null> {
    await this.ensureStorageDirectories();

    const repoDir = this.getRepoDirPath(id);
    const metadataPath = path.join(repoDir, 'metadata.json');

    if (!fs.existsSync(metadataPath)) {
      return null;
    }

    try {
      const raw = await fs.promises.readFile(metadataPath, 'utf-8');
      const current = this.normalizeMetadata(JSON.parse(raw) as RepositoryMetadata);
      const updated = this.normalizeMetadata({
        ...current,
        ...patch,
        id: current.id, // Never mutate repository identity
      });
      await fs.promises.writeFile(metadataPath, JSON.stringify(updated, null, 2), 'utf-8');
      return updated;
    } catch (err) {
      console.error(`[RepositoryService] Failed to update metadata for "${id}":`, err);
      return null;
    }
  }

  /**
   * Deletes an imported repository and its storage directory.
   */
  public static async deleteRepository(id: string): Promise<boolean> {
    await this.ensureStorageDirectories();

    const repoDir = this.getRepoDirPath(id);
    if (!fs.existsSync(repoDir)) {
      return false;
    }

    console.log(`[RepositoryService] Deleting repository directory: ${repoDir}`);
    await fs.promises.rm(repoDir, { recursive: true, force: true });
    return true;
  }
}

