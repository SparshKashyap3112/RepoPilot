import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Loader2,
  FileCode,
  Hash,
  Database,
  Info,
  Check,
  Ban,
} from 'lucide-react';
import { DiffViewer } from './DiffViewer';
import { reviewService } from '../services/reviewService';
import type {
  PatchData,
  PatchValidationData,
  PatchApplyResult,
  PatchRollbackResult,
} from '../types/review';

interface PatchPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  repositoryId: string;
  patch: PatchData;
  validation: PatchValidationData | null;
  isValidating: boolean;
  onValidationChange: (val: PatchValidationData) => void;
  onPatchApplied?: (result: PatchApplyResult) => void;
  onPatchRolledBack?: (result: PatchRollbackResult) => void;
}

export const PatchPreviewModal: React.FC<PatchPreviewModalProps> = ({
  isOpen,
  onClose,
  repositoryId,
  patch,
  validation,
  isValidating,
  onValidationChange,
  onPatchApplied,
  onPatchRolledBack,
}) => {
  // Application State
  const [isApplying, setIsApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<PatchApplyResult | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);

  // Rollback State
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [rollbackResult, setRollbackResult] = useState<PatchRollbackResult | null>(null);
  const [rollbackError, setRollbackError] = useState<string | null>(null);

  // Confirmation Modals State
  const [showApplyConfirm, setShowApplyConfirm] = useState(false);
  const [showRollbackConfirm, setShowRollbackConfirm] = useState(false);

  if (!isOpen) return null;

  // Handle Patch Validation (re-run on demand if needed)
  const handleValidate = async () => {
    try {
      const res = await reviewService.validatePatch(repositoryId, patch);
      onValidationChange(res.validation);
    } catch (err: any) {
      onValidationChange({
        valid: false,
        errors: [err.message || 'Validation request failed.'],
      });
    }
  };

  // Handle Patch Approval & Application
  const handleApproveAndApply = async () => {
    if (!validation || !validation.valid) return;
    setShowApplyConfirm(false);
    setIsApplying(true);
    setApplyError(null);

    try {
      const res = await reviewService.applyPatch(
        repositoryId,
        patch,
        validation,
        true // explicit approval
      );

      setApplyResult(res.result);
      if (onPatchApplied) {
        onPatchApplied(res.result);
      }
    } catch (err: any) {
      setApplyError(err.message || 'Failed to apply patch.');
    } finally {
      setIsApplying(false);
    }
  };

  // Handle Rollback
  const handleRollback = async () => {
    if (!applyResult) return;
    setShowRollbackConfirm(false);
    setIsRollingBack(true);
    setRollbackError(null);

    try {
      const res = await reviewService.rollbackPatch(
        repositoryId,
        patch.file_path,
        applyResult.backup_path,
        applyResult.fixed_hash
      );

      setRollbackResult(res.result);
      if (onPatchRolledBack) {
        onPatchRolledBack(res.result);
      }
    } catch (err: any) {
      setRollbackError(err.message || 'Failed to rollback patch.');
    } finally {
      setIsRollingBack(false);
    }
  };

  const isApplied = Boolean(applyResult?.applied && !rollbackResult?.success);
  const isRolledBack = Boolean(rollbackResult?.success);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 lg:p-6">
      <div className="bg-[#18181B] border border-white/10 rounded-[28px] w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#141416] border-b border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-[#222226] border border-white/10 flex items-center justify-center text-[#B7FF55] shrink-0">
              <FileCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-100 truncate">
                  AI Patch Preview & Verification
                </h3>
                {isApplied && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    Applied
                  </span>
                )}
                {isRolledBack && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    Rolled Back
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-slate-400 truncate flex items-center gap-1.5">
                <span>Target:</span>
                <span className="text-indigo-400 font-semibold">{patch.file_path}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* AI Explanation Card */}
          {patch.explanation && (
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 flex items-start gap-3">
              <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 font-mono mb-1">
                  AI Fix Explanation
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                  {patch.explanation}
                </p>
              </div>
            </div>
          )}

          {/* Validation Status Card */}
          <div
            className={`p-4 rounded-xl border transition-all ${
              isValidating
                ? 'bg-slate-900/40 border-slate-800'
                : validation?.valid
                ? 'bg-emerald-950/20 border-emerald-500/30'
                : 'bg-rose-950/20 border-rose-500/30'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                {isValidating ? (
                  <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                ) : validation?.valid ? (
                  <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
                )}

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100">
                      {isValidating
                        ? 'Validating Patch with AI Service...'
                        : validation?.valid
                        ? 'Patch Validated Successfully'
                        : 'Patch Validation Failed'}
                    </span>
                    {!isValidating && (
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                          validation?.valid
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {validation?.valid ? 'VALID' : 'INVALID'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {isValidating
                      ? 'Checking repository file integrity, diff syntax, and path safety.'
                      : validation?.valid
                      ? 'Integrity confirmed. Hashes match source file and unified diff.'
                      : 'Errors detected. This patch cannot be applied to repository files.'}
                  </p>
                </div>
              </div>

              {!isValidating && (
                <button
                  onClick={handleValidate}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 font-mono transition-colors"
                >
                  Re-Validate
                </button>
              )}
            </div>

            {/* Validation Errors */}
            {validation && !validation.valid && validation.errors && validation.errors.length > 0 && (
              <div className="mt-3 pt-3 border-t border-rose-900/40 space-y-1">
                <span className="text-xs font-semibold text-rose-400 block font-mono">
                  Validation Errors:
                </span>
                {validation.errors.map((err, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-rose-300">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{err}</span>
                  </div>
                ))}
              </div>
            )}

            {/* SHA-256 Hashes */}
            {validation && validation.valid && (
              <div className="mt-3 pt-3 border-t border-emerald-900/40 grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="flex items-center gap-2 text-slate-400 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                  <Hash className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="text-slate-400">Original Hash:</span>
                  <span className="text-slate-300 truncate" title={validation.original_hash}>
                    {validation.original_hash || 'N/A'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-400 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                  <Hash className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span className="text-slate-400">Fixed Hash:</span>
                  <span className="text-indigo-300 truncate" title={validation.fixed_hash}>
                    {validation.fixed_hash || 'N/A'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Success Banner after Application */}
          {applyResult && applyResult.success && (
            <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/40 space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                <CheckCircle2 className="w-4 h-4" />
                <span>Patch successfully applied to source file!</span>
              </div>
              <div className="text-[11px] font-mono text-slate-300 space-y-1 bg-slate-950/70 p-3 rounded-lg border border-slate-800">
                <div className="flex items-center gap-2">
                  <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-slate-400">Verified Backup Path:</span>
                  <span className="text-emerald-300 truncate" title={applyResult.backup_path}>
                    {applyResult.backup_path}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-slate-400">New File Hash:</span>
                  <span className="text-slate-200 truncate">{applyResult.fixed_hash}</span>
                </div>
              </div>
            </div>
          )}

          {/* Application Error */}
          {applyError && (
            <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block font-mono">Patch Application Error:</span>
                <span>{applyError}</span>
              </div>
            </div>
          )}

          {/* Rollback Success Banner */}
          {rollbackResult && rollbackResult.success && (
            <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-500/40 flex items-center gap-2.5 text-amber-300 text-xs">
              <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="font-semibold block font-mono">Rollback Successful:</span>
                <span>
                  {rollbackResult.message || 'Original source code has been restored from backup.'}
                </span>
              </div>
            </div>
          )}

          {/* Rollback Error */}
          {rollbackError && (
            <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block font-mono">Rollback Error:</span>
                <span>{rollbackError}</span>
              </div>
            </div>
          )}

          {/* Diff Viewer */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono mb-2">
              Code Diff & Changes
            </h4>
            <DiffViewer
              filePath={patch.file_path}
              unifiedDiff={patch.unified_diff}
              originalCode={patch.original_code}
              fixedCode={patch.fixed_code}
            />
          </div>
        </div>

        {/* Modal Footer / Actions */}
        <div className="px-6 py-4 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/80 transition-colors flex items-center gap-1.5"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Close / Reject Patch</span>
          </button>

          <div className="flex items-center gap-3">
            {/* Rollback Action: only visible if patch was successfully applied */}
            {isApplied && (
              <button
                onClick={() => setShowRollbackConfirm(true)}
                disabled={isRollingBack}
                className="px-4 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-xs font-medium flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {isRollingBack ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Rollback Changes</span>
              </button>
            )}

            {/* Approve and Apply Action */}
            {!isApplied && !isRolledBack && (
              <button
                onClick={() => setShowApplyConfirm(true)}
                disabled={!validation?.valid || isValidating || isApplying}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title={
                  !validation?.valid
                    ? 'Patch must be validated successfully before applying'
                    : 'Approve and apply this patch to repository'
                }
              >
                {isApplying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Applying Patch...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Approve & Apply Patch</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Dialog: Approve & Apply */}
      {showApplyConfirm && (
        <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0D131F] border border-amber-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-100">
                  Confirm Patch Application
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  You are about to apply this patch to{' '}
                  <span className="font-mono text-indigo-400 font-semibold">
                    {patch.file_path}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-1">
              <div className="flex items-center gap-2 text-emerald-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="font-semibold">Safety Assured:</span>
              </div>
              <p className="text-slate-400 text-[11px] pl-6">
                An automated verified backup will be saved in{' '}
                <code className="text-indigo-300">.repopilot/backups/</code> before atomic file
                replacement. You can safely rollback at any time.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowApplyConfirm(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleApproveAndApply}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium flex items-center gap-1.5 shadow-md transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Yes, Approve & Apply</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Rollback */}
      {showRollbackConfirm && (
        <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0D131F] border border-rose-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-100">
                  Confirm Rollback
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  Are you sure you want to revert changes on{' '}
                  <span className="font-mono text-indigo-400 font-semibold">
                    {patch.file_path}
                  </span>
                  ?
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
              This will restore the original source file using the verified backup. Any subsequent
              uncommitted changes will be replaced.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowRollbackConfirm(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRollback}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs text-white font-medium flex items-center gap-1.5 shadow-md transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yes, Restore Original</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

