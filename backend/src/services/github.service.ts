import { config } from '../config/env';
import { GitHubRepoDetails } from '../types/repository.types';

export class GitHubService {
  /**
   * Parses and validates a GitHub URL.
   * Extracts owner and repository name.
   */
  public static parseGitHubUrl(rawUrl: string): { owner: string; repo: string } {
    if (!rawUrl || typeof rawUrl !== 'string') {
      throw new Error('GitHub URL is required');
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl.trim());
    } catch {
      throw new Error('Invalid URL format');
    }

    const validHosts = new Set(['github.com', 'www.github.com']);
    if (!validHosts.has(parsedUrl.hostname.toLowerCase())) {
      throw new Error('URL must belong to github.com');
    }

    // Split pathname into segments, e.g. /owner/repo
    const segments = parsedUrl.pathname
      .split('/')
      .filter((s) => s.trim().length > 0);

    if (segments.length < 2) {
      throw new Error('URL must contain both repository owner and repository name (e.g., https://github.com/owner/repository)');
    }

    const owner = segments[0].trim();
    const repo = segments[1].replace(/\.git$/i, '').trim();

    // Validate characters: GitHub allows alphanumeric, hyphens, underscores, dots
    const identifierRegex = /^[a-zA-Z0-9_.-]+$/;
    if (!identifierRegex.test(owner) || !identifierRegex.test(repo)) {
      throw new Error('Repository owner or name contains invalid characters');
    }

    if (owner === '.' || owner === '..' || repo === '.' || repo === '..') {
      throw new Error('Malformed repository identifier');
    }

    return { owner, repo };
  }

  /**
   * Retrieves public repository metadata from GitHub REST API.
   */
  public static async fetchRepoDetails(owner: string, repo: string): Promise<GitHubRepoDetails> {
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

    const headers: Record<string, string> = {
      'User-Agent': 'RepoPilot-Importer/1.0',
      'Accept': 'application/vnd.github.v3+json',
    };

    if (config.githubToken) {
      headers['Authorization'] = `Bearer ${config.githubToken}`;
    }

    let response: Response;
    try {
      response = await fetch(apiUrl, { headers });
    } catch (err) {
      throw new Error(`Failed to connect to GitHub API: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (response.status === 404) {
      throw new Error(`GitHub repository "${owner}/${repo}" was not found or is private.`);
    }

    if (response.status === 403) {
      const rateLimitRemaining = response.headers.get('x-ratelimit-remaining');
      if (rateLimitRemaining === '0') {
        throw new Error('GitHub API rate limit exceeded. Please wait a few minutes or provide a GITHUB_TOKEN.');
      }
      throw new Error('Access to GitHub repository forbidden (HTTP 403).');
    }

    if (!response.ok) {
      throw new Error(`GitHub API returned status ${response.status}: ${response.statusText}`);
    }

    interface GitHubApiResponse {
      name: string;
      full_name: string;
      owner: { login: string };
      description: string | null;
      default_branch: string;
      html_url: string;
      private: boolean;
      size: number;
    }

    const data = (await response.json()) as GitHubApiResponse;

    if (data.private) {
      throw new Error(`Repository "${owner}/${repo}" is private. RepoPilot currently supports public repositories.`);
    }

    return {
      name: data.name,
      owner: data.owner?.login || owner,
      description: data.description || null,
      defaultBranch: data.default_branch || 'main',
      htmlUrl: data.html_url || `https://github.com/${owner}/${repo}`,
      isPrivate: data.private || false,
      sizeKb: data.size || 0,
    };
  }

  /**
   * Downloads the repository archive ZIP buffer from GitHub.
   */
  public static async downloadArchive(owner: string, repo: string, ref: string): Promise<Buffer> {
    const downloadUrls = [
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zipball/${encodeURIComponent(ref)}`,
      `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/archive/refs/heads/${encodeURIComponent(ref)}.zip`
    ];

    const headers: Record<string, string> = {
      'User-Agent': 'RepoPilot-Importer/1.0',
      'Accept': 'application/vnd.github.v3+json',
    };

    if (config.githubToken) {
      headers['Authorization'] = `Bearer ${config.githubToken}`;
    }

    let lastError: Error | null = null;

    for (const url of downloadUrls) {
      try {
        console.log(`[GitHubService] Downloading archive from: ${url}`);
        const response = await fetch(url, {
          headers,
          redirect: 'follow',
        });

        if (response.ok) {
          const arrayBuffer = await response.arrayBuffer();
          return Buffer.from(arrayBuffer);
        } else {
          lastError = new Error(`Failed to download repository archive (HTTP ${response.status})`);
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    throw lastError || new Error(`Could not download archive for repository ${owner}/${repo}`);
  }
}

