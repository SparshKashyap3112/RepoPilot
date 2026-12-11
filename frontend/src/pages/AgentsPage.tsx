import React, { useState, useEffect } from 'react';
import {
  Bot,
  Play,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  FileCode,
  Layers,
  Database,
  Check,
  Ban,
  Info,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { RepositorySelector } from '../components/RepositorySelector';
import { agentService } from '../services/agentService';
import { DiffViewer } from '../components/DiffViewer';
import type {
  AgentTaskResult,
  ApprovalRequest,
  ProposalExecutionResult,
} from '../types/agent';

const SAMPLE_TASKS = [
  'Refactor database queries in app.py to use parameterized statements to prevent SQL injection.',
  'Add input validation to authentication token handler and guard against empty tokens.',
  'Improve find_duplicates performance in utils.py by using a set for O(N) lookup.',
];

export const AgentsPage: React.FC = () => {
  const {
    selectedRepoId,
    selectedRepository,
  } = useRepository();

  // Task Input State
  const [userRequest, setUserRequest] = useState<string>(SAMPLE_TASKS[0]);

  // Workflow Execution State
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [taskResult, setTaskResult] = useState<AgentTaskResult | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);

  // Approval State
  const [approvalDetails, setApprovalDetails] = useState<ApprovalRequest | null>(null);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [isRejecting, setIsRejecting] = useState<boolean>(false);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [showRejectModal, setShowRejectModal] = useState<boolean>(false);

  // Execution State
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [executionResult, setExecutionResult] = useState<ProposalExecutionResult | null>(null);
  const [executionError, setExecutionError] = useState<string | null>(null);
  const [showExecuteModal, setShowExecuteModal] = useState<boolean>(false);

  // Active Tab in Details View
  const [activeTab, setActiveTab] = useState<'timeline' | 'plan' | 'proposal' | 'review' | 'execution'>('timeline');

  // Banner Notification
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Strict Repository Isolation: reset active workflow/approval state when switching repositories
  useEffect(() => {
    setTaskResult(null);
    setApprovalDetails(null);
    setWorkflowError(null);
    setExecutionResult(null);
    setExecutionError(null);
    setShowRejectModal(false);
    setShowExecuteModal(false);
    setRejectReason('');
  }, [selectedRepoId]);

  // Keep approval details in sync with workflow output
  useEffect(() => {
    if (taskResult?.approval_request) {
      setApprovalDetails(taskResult.approval_request);
    }
  }, [taskResult]);

  // Run Workflow
  const handleStartWorkflow = async () => {
    if (!selectedRepoId) {
      setWorkflowError('Please select a target repository.');
      return;
    }

    if (!userRequest.trim()) {
      setWorkflowError('Please enter a software engineering task description.');
      return;
    }

    setIsRunning(true);
    setWorkflowError(null);
    setExecutionResult(null);
    setExecutionError(null);

    try {
      const res = await agentService.runWorkflow(selectedRepoId, userRequest.trim());
      setTaskResult(res.result);

      if (res.result.approval_request) {
        setApprovalDetails(res.result.approval_request);
      }

      setNotification({
        type: 'success',
        message: `Workflow completed. Status: ${res.result.status.toUpperCase()}`,
      });
    } catch (err: any) {
      if (err?.data?.result) {
        setTaskResult(err.data.result);
      }
      const detailedMsg =
        Array.isArray(err?.data?.errors) && err.data.errors.length > 0
          ? `${err.message} (${err.data.errors.join(' | ')})`
          : err.message;
      setWorkflowError(detailedMsg || 'Workflow execution failed. Ensure the AI service is running.');
    } finally {
      setIsRunning(false);
    }
  };

  // Approve Proposal
  const handleApprove = async () => {
    if (!selectedRepoId || !approvalDetails) return;

    setIsApproving(true);
    try {
      await agentService.approveProposal(selectedRepoId, approvalDetails.approval_id);
      setApprovalDetails((prev) => (prev ? { ...prev, status: 'approved', decision: 'approved' } : null));
      setNotification({
        type: 'success',
        message: 'Proposal successfully approved! You can now safely execute the patch.',
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to approve proposal.',
      });
    } finally {
      setIsApproving(false);
    }
  };

  // Reject Proposal
  const handleReject = async () => {
    if (!selectedRepoId || !approvalDetails) return;

    setIsRejecting(true);
    try {
      const reason = rejectReason.trim() || 'Rejected by user';
      await agentService.rejectProposal(selectedRepoId, approvalDetails.approval_id, reason);
      setApprovalDetails((prev) => (prev ? { ...prev, status: 'rejected', decision: reason } : null));
      setShowRejectModal(false);
      setNotification({
        type: 'info',
        message: 'Proposal rejected.',
      });
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to reject proposal.',
      });
    } finally {
      setIsRejecting(false);
    }
  };

  // Execute Approved Changes
  const handleExecute = async () => {
    if (!selectedRepoId || !approvalDetails) return;

    setShowExecuteModal(false);
    setIsExecuting(true);
    setExecutionError(null);

    try {
      const res = await agentService.executeApproved(selectedRepoId, approvalDetails.approval_id);
      setExecutionResult(res.result);
      setApprovalDetails((prev) => (prev ? { ...prev, status: 'executed' } : null));
      setActiveTab('execution');
      setNotification({
        type: 'success',
        message: 'Approved changes executed and atomic backup created!',
      });
    } catch (err: any) {
      setExecutionError(err.message || 'Execution failed. Check repository logs.');
      setNotification({
        type: 'error',
        message: err.message || 'Execution failed.',
      });
    } finally {
      setIsExecuting(false);
    }
  };

  // Agent status indicator helper
  const isAgentDone = (name: string) => taskResult?.completed_agents?.includes(name);

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* Top Banner Notice */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs font-mono animate-in fade-in ${
            notification.type === 'success'
              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
              : notification.type === 'error'
              ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
              : 'bg-indigo-950/30 border-indigo-500/40 text-indigo-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {notification.type === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" />}
            {notification.type === 'info' && <Info className="w-4 h-4 shrink-0" />}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-200">
            &times;
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.04] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-black text-white font-heading tracking-wider uppercase">
              AUTONOMOUS AGENT CENTER
            </h1>
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] border border-[#B7FF55]/30">
              ACTIVE
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
            Collaborative multi-agent workflows (Planner, Research, Coding, Reviewer) with mandatory human-in-the-loop approval.
          </p>
        </div>

        {/* Repository Selector Dropdown */}
        <RepositorySelector showIndexButton />
      </div>

      {/* Task Input Section */}
      <div className="rounded-[26px] border border-white/[0.06] bg-[#18181B] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#B7FF55]" />
            <span className="text-xs font-heading font-black uppercase tracking-widest text-zinc-300">
              Autonomous Engineering Task
            </span>
            {selectedRepository && (
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#131315] border border-white/10 text-[#B7FF55]">
                Target: {selectedRepository.name} ({selectedRepository.importSource.toUpperCase()})
              </span>
            )}
          </div>

          {/* Sample Prompts */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-zinc-400 font-mono">Sample Tasks:</span>
            {SAMPLE_TASKS.map((task, idx) => (
              <button
                key={idx}
                onClick={() => setUserRequest(task)}
                className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#131315] hover:bg-[#222226] text-zinc-300 border border-white/5 transition-colors truncate max-w-[200px] cursor-pointer"
                title={task}
              >
                Task #{idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Task Textarea */}
        <div className="relative">
          <textarea
            value={userRequest}
            onChange={(e) => setUserRequest(e.target.value)}
            rows={4}
            placeholder="Describe what you want the multi-agent system to accomplish (e.g., refactor, bugfix, security hardening, feature addition)..."
            className="w-full rounded-2xl bg-[#0F0F11] border border-white/5 p-4 font-mono text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-[#B7FF55] leading-relaxed transition-all resize-y"
          />
        </div>

        {/* Action Row */}
        <div className="flex items-center justify-between pt-1">
          <div className="text-xs text-zinc-400 font-mono flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#B7FF55]" />
            <span>Human approval mandatory before any file modification</span>
          </div>

          <button
            onClick={handleStartWorkflow}
            disabled={isRunning || !selectedRepoId || !userRequest.trim()}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] text-black text-xs font-heading font-bold shadow-[0_0_16px_rgba(183,255,85,0.35)] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-black" />
                <span>Orchestrating Agents...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-black fill-current" />
                <span>Launch Autonomous Agents</span>
              </>
            )}
          </button>
        </div>

        {workflowError && (
          <div className="p-3.5 rounded-2xl bg-[#FF5C5C]/10 border border-[#FF5C5C]/20 text-[#FF5C5C] text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#FF5C5C] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block font-mono">Workflow Error:</span>
              <span>{workflowError}</span>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Agent Pipeline Status Indicator */}
      {(isRunning || taskResult) && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B0F17] p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-200">
                Agent Pipeline Execution Status
              </span>
            </div>
            {taskResult && (
              <span
                className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold border uppercase ${
                  taskResult.status === 'completed' || taskResult.status === 'waiting_for_approval'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : taskResult.status === 'running'
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                }`}
              >
                {taskResult.status.replace(/_/g, ' ')}
              </span>
            )}
          </div>

          {/* Stepper Timeline */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { name: 'PlannerAgent', label: '1. Planner', role: 'Decomposes task' },
              { name: 'ResearchAgent', label: '2. Research', role: 'Hybrid RAG retrieval' },
              { name: 'CodingAgent', label: '3. Coding', role: 'Produces patch proposal' },
              { name: 'ReviewerAgent', label: '4. Reviewer', role: 'Evaluates risk & quality' },
              { name: 'ApprovalWorkflow', label: '5. Human Approval', role: 'User decision gate' },
            ].map((step, idx) => {
              const isCompleted = isAgentDone(step.name) || (step.name === 'ApprovalWorkflow' && Boolean(approvalDetails));
              const isCurrent = isRunning && !isCompleted;

              return (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isCompleted
                      ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                      : isCurrent
                      ? 'bg-indigo-950/30 border-indigo-500/50 text-indigo-200 animate-pulse'
                      : 'bg-slate-900/40 border-slate-800 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono font-semibold">{step.label}</span>
                    {isCompleted ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : isCurrent ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 opacity-40" />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono truncate">{step.role}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Human Approval Decision Card */}
      {approvalDetails && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/15 p-5 space-y-4 shadow-xl animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-100 font-sans">
                    Human Approval Required
                  </h3>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border uppercase ${
                      approvalDetails.status === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : approvalDetails.status === 'executed'
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                        : approvalDetails.status === 'rejected'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {approvalDetails.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  Approval ID: <span className="text-indigo-400">{approvalDetails.approval_id}</span>
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {approvalDetails.status === 'pending' && (
                <>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    disabled={isRejecting}
                    className="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Reject Proposal</span>
                  </button>

                  <button
                    onClick={handleApprove}
                    disabled={isApproving}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 shadow-md shadow-emerald-950/50 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isApproving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Approve Proposal</span>
                  </button>
                </>
              )}

              {approvalDetails.status === 'approved' && (
                <button
                  onClick={() => setShowExecuteModal(true)}
                  disabled={isExecuting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-emerald-950/60 transition-all cursor-pointer animate-bounce"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Execute Approved Changes</span>
                </button>
              )}

              {approvalDetails.status === 'executed' && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-500/30">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Patches Executed with Verified Backup</span>
                </div>
              )}
            </div>
          </div>

          {/* Limits and Summary stats */}
          {approvalDetails.limits && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[11px] font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between text-slate-300">
                <span className="text-slate-400">Files Affected:</span>
                <span className="text-indigo-400 font-bold">{approvalDetails.limits.file_count || 1}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between text-slate-300">
                <span className="text-slate-400">Added Lines:</span>
                <span className="text-emerald-400 font-bold">+{approvalDetails.limits.total_added_lines || 0}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between text-slate-300">
                <span className="text-slate-400">Proposal Size:</span>
                <span className="text-slate-200">{approvalDetails.limits.total_characters || 0} chars</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Workflow Details & Tabs */}
      {taskResult && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B0F17] overflow-hidden shadow-2xl">
          {/* Tabs Header */}
          <div className="px-5 py-3 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1">
              {[
                { id: 'timeline', label: 'Activity Timeline', icon: Clock },
                { id: 'plan', label: 'Planner Output', icon: Layers },
                { id: 'proposal', label: 'Code Proposal', icon: FileCode },
                { id: 'review', label: 'Review Findings', icon: ShieldCheck },
                { id: 'execution', label: 'Execution & Rollback', icon: Database },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium font-mono transition-all ${
                      activeTab === tab.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Body */}
          <div className="p-6">
            {/* Timeline Tab */}
            {activeTab === 'timeline' && (
              <div className="space-y-3 font-mono text-xs">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Multi-Agent Activity Log ({taskResult.execution_log.length} Events)
                </h4>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-2 divide-y divide-slate-800/40">
                  {taskResult.execution_log.map((log, idx) => (
                    <div key={idx} className="pt-2 flex items-start gap-3 text-slate-300">
                      <span className="text-[10px] text-slate-500 whitespace-nowrap mt-0.5">
                        {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : `#${idx + 1}`}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300 text-[10px] font-semibold shrink-0">
                        {log.agent}
                      </span>
                      <span className="text-slate-300 font-sans text-xs leading-relaxed">
                        {log.message}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Planner Output Tab */}
            {activeTab === 'plan' && taskResult.execution_plan && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
                  <h4 className="text-xs font-mono font-semibold uppercase text-indigo-400 mb-1">
                    Plan Summary
                  </h4>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {taskResult.execution_plan.plan_summary}
                  </p>
                  <div className="mt-2 text-[11px] font-mono text-slate-400 flex items-center gap-2">
                    <span>Task Type:</span>
                    <span className="text-slate-200 font-semibold uppercase">
                      {taskResult.execution_plan.task_type || 'engineering'}
                    </span>
                    <span className="mx-2">•</span>
                    <span>Required Agents:</span>
                    <span className="text-indigo-300">
                      {taskResult.execution_plan.required_agents?.join(', ')}
                    </span>
                  </div>
                </div>

                {taskResult.execution_plan.plan_steps && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-mono font-semibold text-slate-400 uppercase">
                      Execution Steps
                    </h5>
                    <div className="space-y-2">
                      {taskResult.execution_plan.plan_steps.map((step, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-slate-900/30 border border-slate-800 flex items-start gap-3 text-xs"
                        >
                          <span className="h-6 w-6 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center font-mono text-[11px] font-bold shrink-0">
                            {step.step_number || idx + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <span className="font-mono text-indigo-400 font-semibold block text-[11px]">
                              {step.agent}
                            </span>
                            <p className="text-slate-300 text-xs mt-0.5">{step.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Code Proposal Tab */}
            {activeTab === 'proposal' && taskResult.code_proposal && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
                  <h4 className="text-xs font-mono font-semibold uppercase text-indigo-400 mb-1">
                    Proposal Summary
                  </h4>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {taskResult.code_proposal.summary}
                  </p>
                </div>

                {taskResult.code_proposal.changes?.map((change, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                      <div className="flex items-center gap-2">
                        <FileCode className="w-4 h-4 text-indigo-400" />
                        <span className="text-slate-200 font-semibold">{change.file_path}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400 uppercase">
                          {change.change_type}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">{change.explanation}</span>
                    </div>

                    <DiffViewer
                      filePath={change.file_path}
                      unifiedDiff={change.unified_diff || ''}
                      originalCode={change.original_code || ''}
                      fixedCode={change.proposed_code || ''}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Review Findings Tab */}
            {activeTab === 'review' && taskResult.code_review && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-mono font-semibold uppercase text-slate-400">
                      Reviewer Assessment
                    </h4>
                    <p className="text-xs text-slate-200 mt-1">
                      {taskResult.code_review.review_summary}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono text-slate-500 uppercase block">
                      Overall Risk
                    </span>
                    <span
                      className={`text-sm font-mono font-bold uppercase px-2.5 py-1 rounded-lg border ${
                        taskResult.code_review.overall_risk === 'low'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : taskResult.code_review.overall_risk === 'medium'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {taskResult.code_review.overall_risk}
                    </span>
                  </div>
                </div>

                {taskResult.code_review.findings?.length === 0 ? (
                  <div className="p-6 text-center text-xs font-mono text-emerald-400 bg-emerald-950/20 rounded-xl border border-emerald-500/30">
                    ✓ No blocking code review issues detected. Approved for human verification.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {taskResult.code_review.findings.map((finding, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-900/30 border border-slate-800 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-100">{finding.title}</span>
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {finding.severity}
                          </span>
                        </div>
                        <p className="text-slate-300 text-[11px]">{finding.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Execution & Rollback Tab */}
            {activeTab === 'execution' && (
              <div className="space-y-4">
                {executionResult ? (
                  <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/40 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Patch Execution Successful</span>
                    </div>
                    <div className="space-y-2 font-mono text-xs">
                      {executionResult.results?.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1 text-[11px]"
                        >
                          <div className="flex items-center gap-2 text-indigo-300">
                            <FileCode className="w-3.5 h-3.5" />
                            <span>{item.file_path}</span>
                          </div>
                          {item.backup_path && (
                            <div className="text-slate-400 truncate">
                              Backup saved: <span className="text-slate-300">{item.backup_path}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-slate-500 font-mono">
                    No execution results yet. Patches must receive human approval before execution.
                  </div>
                )}

                {executionError && (
                  <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block font-mono">Execution Error:</span>
                      <span>{executionError}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Reject Proposal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0D131F] border border-rose-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 font-sans">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-100">Reject Code Proposal</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Provide an optional reason for the rejection record.
                </p>
              </div>
            </div>

            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (optional)..."
              rows={3}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-rose-500 font-mono"
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs text-white font-medium flex items-center gap-1.5 shadow-md transition-colors"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Confirm Rejection</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Execute Changes */}
      {showExecuteModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0D131F] border border-emerald-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 font-sans">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-100">
                  Execute Approved Code Changes
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  You are about to apply approved modifications to the selected repository.
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-1">
              <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px]">
                <Database className="w-4 h-4 shrink-0" />
                <span className="font-semibold">Automated Backup Guarantee</span>
              </div>
              <p className="text-slate-400 text-[11px] pl-6">
                Backups are created automatically in{' '}
                <code className="text-indigo-300">.repopilot/backups/</code> before atomic replacement.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowExecuteModal(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleExecute}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium flex items-center gap-1.5 shadow-md transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Yes, Execute Now</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
