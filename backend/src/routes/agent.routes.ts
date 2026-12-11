import { Router } from 'express';
import {
  runAgentWorkflowController,
  getTaskStatusController,
  listTasksController,
  getApprovalController,
  approveProposalController,
  rejectProposalController,
  executeApprovedController,
} from '../controllers/agent.controller';

const router = Router();

// POST /api/agents/run
router.post('/run', runAgentWorkflowController);

// GET /api/agents/:repositoryId/tasks/:taskId
router.get('/:repositoryId/tasks/:taskId', getTaskStatusController);

// GET /api/agents/:repositoryId/tasks
router.get('/:repositoryId/tasks', listTasksController);

// GET /api/agents/:repositoryId/approvals/:approvalId
router.get('/:repositoryId/approvals/:approvalId', getApprovalController);

// POST /api/agents/:repositoryId/approvals/:approvalId/approve
router.post('/:repositoryId/approvals/:approvalId/approve', approveProposalController);

// POST /api/agents/:repositoryId/approvals/:approvalId/reject
router.post('/:repositoryId/approvals/:approvalId/reject', rejectProposalController);

// POST /api/agents/:repositoryId/approvals/:approvalId/execute
router.post('/:repositoryId/approvals/:approvalId/execute', executeApprovedController);

export default router;

