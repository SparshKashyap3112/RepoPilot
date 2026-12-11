export interface TestFailureItem {
  test_name: string;
  message: string;
}

export interface RootCauseDiagnosis {
  test_name: string;
  file: string;
  likely_cause: string;
  suggested_fix: string;
}

export interface TestAnalysisData {
  has_failures: boolean;
  failures_analyzed: number;
  root_causes: RootCauseDiagnosis[];
  analysis_summary: string;
  recommended_action: string;
}

export interface TestExecutionData {
  framework: string;
  command: string;
  exit_code: number;
  passed: boolean;
  total_tests: number;
  passed_tests: number;
  failed_tests: number;
  failures: TestFailureItem[];
  stdout: string;
  stderr: string;
  execution_time_seconds: number;
}

export interface GeneratedTestCase {
  name: string;
  description: string;
  type: string;
}

export interface TestGenerationData {
  framework: string;
  test_file_path: string;
  summary: string;
  test_cases: GeneratedTestCase[];
  test_code: string;
}

export interface DocumentationSection {
  heading: string;
  content: string;
}

export interface DocumentationData {
  doc_type: string;
  target_file: string;
  title: string;
  summary: string;
  sections: DocumentationSection[];
  mermaid_diagram?: string | null;
  content: string;
}

