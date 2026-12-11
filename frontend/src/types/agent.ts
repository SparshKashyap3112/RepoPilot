export interface ExecutionStep {
  step_number: number;
  agent: string;
  description: string;
  expected_outcome?: string;
}

export interface ExecutionPlan {
  task_type?: string;
  required_agents: string[];
  plan_summary: string;
  plan_steps: ExecutionStep[];
}

export interface ResearchFindings {
  summary?: string;
  files_found?: string[];
  relevant_code?: Array<{
    file_path: string;
    content: string;
    start_line?: number;
    end_line?: number;
  }>;
}

export interface ProposedChange {
  file_path: string;
  change_type: 'create' | 'modify' | 'delete';
  explanation: string;
  original_code?: string;
  proposed_code: string;
  unified_diff?: string;
}

export interface CodeProposal {
  summary: string;
  applied: boolean;
  changes: ProposedChange[];
}

export interface ReviewFinding {
  title: string;
  category: string;
  severity: string;
  file_path?: string;
  line_number?: number;
  description: string;
  recommendation?: string;
}

export interface CodeReviewOutput {
  review_summary: string;
  overall_risk: 'low' | 'medium' | 'high' | 'critical';
  recommendation: 'ready_for_human_approval' | 'changes_required' | string;
  findings: ReviewFinding[];
}

export interface ApprovalRequest {
  approval_id: string;
  task_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  fingerprint: string;
  limits: {
    file_count: number;
    total_characters: number;
    total_added_lines: number;
  };
  decision: string | null;
  proposal?: CodeProposal;
  review?: CodeReviewOutput;
}

export interface ExecutionLogItem {
  agent: string;
  message: string;
  timestamp: string;
}

export interface ExecutionErrorItem {
  agent: string;
  error: string;
  timestamp: string;
}

export interface AgentTaskResult {
  success: boolean;
  task_id: string;
  status: 'pending' | 'running' | 'waiting_for_approval' | 'completed' | 'failed';
  execution_plan?: ExecutionPlan;
  code_proposal?: CodeProposal;
  code_review?: CodeReviewOutput;
  approval_request?: ApprovalRequest;
  approval_id?: string | null;
  completed_agents: string[];
  execution_log: ExecutionLogItem[];
  errors: ExecutionErrorItem[];
}

export interface PatchExecutionResultItem {
  success: boolean;
  file_path: string;
  backup_path?: string;
  message?: string;
}

export interface ProposalExecutionResult {
  success: boolean;
  status: string;
  applied: boolean;
  message?: string;
  results: PatchExecutionResultItem[];
}

