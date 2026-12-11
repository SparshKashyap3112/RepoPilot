import { config } from '../config/env';

export interface TestExecutionResponse {
  status: string;
  repositoryId: string;
  execution: {
    framework: string;
    command: string;
    exit_code: number;
    passed: boolean;
    total_tests: number;
    passed_tests: number;
    failed_tests: number;
    failures: Array<{ test_name: string; message: string }>;
    stdout: string;
    stderr: string;
    execution_time_seconds: number;
  };
  analysis?: {
    has_failures: boolean;
    failures_analyzed: number;
    root_causes: Array<{
      test_name: string;
      file: string;
      likely_cause: string;
      suggested_fix: string;
    }>;
    analysis_summary: string;
    recommended_action: string;
  } | null;
  generated_tests?: any[];
}

export interface TestGenerationResponse {
  status: string;
  repositoryId: string;
  test_generation: {
    framework: string;
    test_file_path: string;
    summary: string;
    test_cases: Array<{
      name: string;
      description: string;
      type: string;
    }>;
    test_code: string;
  };
}

export interface DocumentationResponse {
  status: string;
  repositoryId: string;
  documentation: {
    doc_type: string;
    target_file: string;
    title: string;
    summary: string;
    sections: Array<{ heading: string; content: string }>;
    mermaid_diagram?: string | null;
    content: string;
  };
}

export class TestingService {
  private static getBaseUrl(): string {
    return config.aiServiceUrl.replace(/\/+$/, '');
  }

  private static async request<T>(
    endpoint: string,
    body: Record<string, any>,
    timeoutMs: number = 60000
  ): Promise<T> {
    const url = `${this.getBaseUrl()}${endpoint}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        let errorDetail = `AI Service returned HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson.detail) {
            errorDetail = typeof errJson.detail === 'string'
              ? errJson.detail
              : JSON.stringify(errJson.detail);
          }
        } catch {
          const text = await response.text();
          if (text) errorDetail = text;
        }
        throw new Error(errorDetail);
      }

      return (await response.json()) as T;
    } catch (error: any) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        throw new Error(`Testing service request timed out after ${timeoutMs / 1000}s`);
      }
      throw error;
    }
  }

  /**
   * Runs tests in repository sandbox and executes failure diagnosis if failing.
   */
  public static async runTests(
    repositoryId: string,
    testFile?: string,
    framework?: string
  ): Promise<TestExecutionResponse> {
    return this.request<TestExecutionResponse>(
      '/testing/run',
      { repositoryId, testFile, framework },
      60000
    );
  }

  /**
   * Generates a test suite for a target source file without writing to disk.
   */
  public static async generateTests(
    repositoryId: string,
    targetFile: string,
    contextNotes?: string
  ): Promise<TestGenerationResponse> {
    return this.request<TestGenerationResponse>(
      '/testing/generate',
      { repositoryId, targetFile, contextNotes },
      90000
    );
  }

  /**
   * Generates technical documentation (README, API, Architecture).
   */
  public static async generateDocumentation(
    repositoryId: string,
    docType: string = 'readme',
    targetFile?: string
  ): Promise<DocumentationResponse> {
    return this.request<DocumentationResponse>(
      '/documentation/generate',
      { repositoryId, docType, targetFile },
      90000
    );
  }
}
