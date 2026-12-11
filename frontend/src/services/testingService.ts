import { apiClient } from './api';
import type {
  TestExecutionData,
  TestAnalysisData,
  TestGenerationData,
  DocumentationData,
} from '../types/testing';

export const testingService = {
  /**
   * Executes repository tests in an allowlisted sandbox and analyzes failures.
   */
  async runTests(
    repositoryId: string,
    testFile?: string,
    framework?: string
  ): Promise<{
    status: string;
    repositoryId: string;
    execution: TestExecutionData;
    analysis?: TestAnalysisData | null;
  }> {
    return apiClient<{
      status: string;
      repositoryId: string;
      execution: TestExecutionData;
      analysis?: TestAnalysisData | null;
    }>('/api/testing/run', {
      method: 'POST',
      body: JSON.stringify({
        repositoryId,
        testFile,
        framework,
      }),
    });
  },

  /**
   * Generates a complete test suite for a target source file without writing to disk.
   */
  async generateTests(
    repositoryId: string,
    targetFile: string,
    contextNotes?: string
  ): Promise<{
    status: string;
    repositoryId: string;
    test_generation: TestGenerationData;
  }> {
    return apiClient<{
      status: string;
      repositoryId: string;
      test_generation: TestGenerationData;
    }>('/api/testing/generate', {
      method: 'POST',
      body: JSON.stringify({
        repositoryId,
        targetFile,
        contextNotes,
      }),
    });
  },

  /**
   * Generates technical documentation (README, API, Architecture).
   */
  async generateDocumentation(
    repositoryId: string,
    docType: string = 'readme',
    targetFile?: string
  ): Promise<{
    status: string;
    repositoryId: string;
    documentation: DocumentationData;
  }> {
    return apiClient<{
      status: string;
      repositoryId: string;
      documentation: DocumentationData;
    }>('/api/testing/documentation', {
      method: 'POST',
      body: JSON.stringify({
        repositoryId,
        docType,
        targetFile,
      }),
    });
  },
};

