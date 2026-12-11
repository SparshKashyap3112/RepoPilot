export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';
export type PriorityLevel = 'P0 - Immediate' | 'P1 - High' | 'P2 - Normal' | 'P3 - Low';
export type ReviewCategory = 'bug' | 'security' | 'performance' | 'code_quality' | 'reliability';

export interface ReviewFinding {
  title: string;
  category: ReviewCategory | string;
  severity: SeverityLevel;
  file_path: string;
  line_number: number;
  description: string;
  recommendation: string;
  confidence: number;
  priority_score: number;
  priority: PriorityLevel | string;
}

export interface SeveritySummary {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export interface CodeReviewData {
  review_summary: string;
  overall_risk: 'critical' | 'high' | 'medium' | 'low' | 'none';
  findings: ReviewFinding[];
  total_findings: number;
  severity_summary: SeveritySummary;
  files_reviewed?: number;
  total_added_lines?: number;
  total_deleted_lines?: number;
}

export interface CodeReviewResponse {
  status: string;
  repositoryId: string;
  review: CodeReviewData;
}

export interface PatchData {
  file_path: string;
  explanation: string;
  original_code: string;
  fixed_code: string;
  unified_diff: string;
  requires_validation: boolean;
  applied: boolean;
}

export interface PatchValidationData {
  valid: boolean;
  errors: string[];
  file_path?: string;
  target_path?: string;
  original_hash?: string;
  fixed_hash?: string;
  message?: string;
  requires_approval?: boolean;
  applied?: boolean;
}

export interface PatchApplyResult {
  success: boolean;
  message: string;
  file_path: string;
  backup_path: string;
  fixed_hash: string;
  applied: boolean;
}

export interface PatchRollbackResult {
  success: boolean;
  message: string;
  restored_file?: string;
}

