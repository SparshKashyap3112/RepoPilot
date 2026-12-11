import AdmZip from 'adm-zip';
import path from 'path';
import fs from 'fs';
import { ArchiveExtractionResult } from '../types/repository.types';

export class ArchiveService {
  /**
   * Directory names that should never be stored in repository source.
   */
  private static readonly EXCLUDED_DIRECTORIES = new Set([
    'node_modules',
    '.git',
    'dist',
    'build',
    '.next',
    '.nuxt',
    '__pycache__',
    '.venv',
    'venv',
    'env',
    '.idea',
    '.vscode',
    'coverage',
    '.turbo',
    '.cache',
    'out'
  ]);

  /**
   * Checks whether a given zip entry path belongs to an excluded folder.
   */
  public static isExcludedPath(normalizedPath: string): boolean {
    const segments = normalizedPath.split(/[/\\]/);
    return segments.some((segment) => this.EXCLUDED_DIRECTORIES.has(segment.toLowerCase()));
  }

  /**
   * Safely extracts a ZIP archive into the destination directory.
   * Defends against Zip Slip / path traversal attacks and strips root wrapper folder if present.
   */
  public static async extractZipSafely(
    zipSource: Buffer | string,
    destinationDir: string
  ): Promise<ArchiveExtractionResult> {
    const resolvedDestDir = path.resolve(destinationDir);

    // Ensure target destination directory exists
    await fs.promises.mkdir(resolvedDestDir, { recursive: true });

    let zip: AdmZip;
    try {
      zip = new AdmZip(zipSource);
    } catch (err) {
      throw new Error(`Invalid or corrupted ZIP archive: ${err instanceof Error ? err.message : String(err)}`);
    }

    const zipEntries = zip.getEntries();
    if (!zipEntries || zipEntries.length === 0) {
      throw new Error('ZIP archive is empty');
    }

    // Determine if archive has a common top-level directory wrapper (e.g. GitHub's owner-repo-hash/)
    const validEntries = zipEntries.filter((e) => !e.isDirectory);
    const rootSegments = new Set<string>();

    for (const entry of zipEntries) {
      const cleanName = entry.entryName.replace(/^[/\\]+/, '');
      const parts = cleanName.split(/[/\\]/);
      if (parts.length > 1 && parts[0]) {
        rootSegments.add(parts[0]);
      }
    }

    // If all entries with paths share the exact same single top-level folder, strip it
    const commonPrefix = rootSegments.size === 1 ? Array.from(rootSegments)[0] + '/' : null;

    let fileCount = 0;
    let totalSizeBytes = 0;
    const extractedFiles: string[] = [];

    for (const entry of zipEntries) {
      if (entry.isDirectory) {
        continue;
      }

      let relativePath = entry.entryName.replace(/^[/\\]+/, '');

      // Strip common root folder prefix if present
      if (commonPrefix && relativePath.startsWith(commonPrefix)) {
        relativePath = relativePath.slice(commonPrefix.length);
      }

      if (!relativePath || relativePath.trim() === '') {
        continue;
      }

      // Check for path traversal attempts (Zip Slip)
      if (
        relativePath.includes('\0') ||
        relativePath.includes('..') ||
        path.isAbsolute(relativePath)
      ) {
        throw new Error(`Malicious ZIP entry path detected: "${entry.entryName}"`);
      }

      // Skip excluded directories (node_modules, .git, dist, build, etc.)
      if (this.isExcludedPath(relativePath)) {
        continue;
      }

      const targetPath = path.resolve(resolvedDestDir, relativePath);

      // Verify that resolved target path is strictly inside destinationDir
      if (!targetPath.startsWith(resolvedDestDir + path.sep)) {
        throw new Error(`Path traversal violation detected: "${entry.entryName}"`);
      }

      // Ensure parent directory exists
      const targetDir = path.dirname(targetPath);
      await fs.promises.mkdir(targetDir, { recursive: true });

      // Extract file data
      const data = entry.getData();
      await fs.promises.writeFile(targetPath, data);

      fileCount++;
      totalSizeBytes += data.length;
      extractedFiles.push(relativePath);
    }

    return {
      fileCount,
      totalSizeBytes,
      extractedFiles,
    };
  }
}

