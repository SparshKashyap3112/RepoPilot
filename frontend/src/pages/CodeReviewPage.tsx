import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  FileCode,
  Loader2,
  Play,
  Sparkles,
  Filter,
  Search,
  CheckCircle2,
  Upload,
  Code2,
  FileCheck,
  Info,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { RepositorySelector } from '../components/RepositorySelector';
import { reviewService } from '../services/reviewService';
import { PatchPreviewModal } from '../components/PatchPreviewModal';
import type {
  CodeReviewData,
  ReviewFinding,
  PatchData,
  PatchValidationData,
  PatchApplyResult,
  PatchRollbackResult,
  SeverityLevel,
} from '../types/review';

// Preset realistic sample diffs for quick, comprehensive testing
const SAMPLE_DIFF_SECURITY = `diff --git a/app.py b/app.py
--- a/app.py
+++ b/app.py
@@ -10,4 +10,4 @@
 def get_user(user_id):
-    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
+    query = "SELECT * FROM users WHERE id = %s"
-    return database.execute(query)
+    return database.execute(query, (user_id,))
`;

const SAMPLE_DIFF_BUG = `diff --git a/auth.py b/auth.py
--- a/auth.py
+++ b/auth.py
@@ -25,4 +25,5 @@
 def verify_token(token):
-    if token == None:
+    if not token or not isinstance(token, str):
         return False
-    return token.startswith("Bearer ")
+    parts = token.split(" ")
+    return len(parts) == 2 and parts[0] == "Bearer" and len(parts[1]) > 0
`;

const SAMPLE_DIFF_PERFORMANCE = `diff --git a/utils.py b/utils.py
--- a/utils.py
+++ b/utils.py
@@ -40,4 +40,3 @@
 def find_duplicates(items):
-    duplicates = []
-    for item in items:
-        if items.count(item) > 1 and item not in duplicates:
-            duplicates.append(item)
-    return duplicates
+    seen = set()
+    duplicates = set()
+    for item in items:
+        if item in seen:
+            duplicates.add(item)
+        else:
+            seen.add(item)
+    return list(duplicates)
`;

export const CodeReviewPage: React.FC = () => {
  const {
    selectedRepoId,
    selectedRepository,
  } = useRepository();

  // Diff Input State
  const [diffInput, setDiffInput] = useState<string>(SAMPLE_DIFF_SECURITY);
  const [repoContext, setRepoContext] = useState<string>('');

  // Review Execution State
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [reviewData, setReviewData] = useState<CodeReviewData | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Filtering State
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Patch Workflow State
  const [activePatch, setActivePatch] = useState<PatchData | null>(null);
  const [activeValidation, setActiveValidation] = useState<PatchValidationData | null>(null);
  const [isGeneratingPatch, setIsGeneratingPatch] = useState<boolean>(false);
  const [patchFindingIndex, setPatchFindingIndex] = useState<number | null>(null);
  const [isValidatingPatch, setIsValidatingPatch] = useState<boolean>(false);
  const [isPatchModalOpen, setIsPatchModalOpen] = useState<boolean>(false);

  // Global Notification State
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-dismiss banners after 6s
  useEffect(() => {
    if (bannerNotice) {
      const timer = setTimeout(() => setBannerNotice(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [bannerNotice]);

  // Strict Repository Isolation: Clear previous repo review/patch state on switch
  useEffect(() => {
    setReviewData(null);
    setReviewError(null);
    setActivePatch(null);
    setActiveValidation(null);
    setIsPatchModalOpen(false);
  }, [selectedRepoId]);

  // Handle Diff File Upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setDiffInput(content);
        setBannerNotice({
          type: 'info',
          text: `Loaded diff file: ${file.name} (${content.split('\n').length} lines)`,
        });
      }
    };
    reader.readAsText(file);
  };

  // Run AI Code Review
  const handleStartReview = async () => {
    if (!selectedRepoId) {
      setReviewError('Please select a repository first.');
      return;
    }

    if (!diffInput.trim()) {
      setReviewError('Please provide a Git diff to review.');
      return;
    }

    setIsReviewing(true);
    setReviewError(null);
    setReviewData(null);

    try {
      const res = await reviewService.reviewDiff(
        selectedRepoId,
        diffInput.trim(),
        repoContext.trim()
      );

      setReviewData(res.review);
      setBannerNotice({
        type: 'success',
        text: `Code review completed: ${res.review.total_findings} finding(s) discovered. Overall risk: ${res.review.overall_risk.toUpperCase()}`,
      });
    } catch (err: any) {
      setReviewError(
        err.message || 'Failed to complete code review. Ensure the Python AI service is running.'
      );
    } finally {
      setIsReviewing(false);
    }
  };

  // Generate Patch for an Individual Finding
  const handleGeneratePatch = async (finding: ReviewFinding, index: number) => {
    if (!selectedRepoId) return;

    setPatchFindingIndex(index);
    setIsGeneratingPatch(true);

    try {
      // Step 1: Generate Patch
      const patchRes = await reviewService.generatePatch(selectedRepoId, finding);
      const generatedPatch = patchRes.patch;
      setActivePatch(generatedPatch);

      // Step 2: Automatically Validate Patch with AI service
      setIsValidatingPatch(true);
      setIsPatchModalOpen(true);

      const valRes = await reviewService.validatePatch(selectedRepoId, generatedPatch);
      setActiveValidation(valRes.validation);
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: `Patch generation failed: ${err.message || 'Unknown error'}`,
      });
    } finally {
      setIsGeneratingPatch(false);
      setIsValidatingPatch(false);
      setPatchFindingIndex(null);
    }
  };

  // Patch Application Callback
  const handlePatchApplied = (result: PatchApplyResult) => {
    setBannerNotice({
      type: 'success',
      text: `Patch successfully applied to ${result.file_path}. Backup created.`,
    });
  };

  // Patch Rollback Callback
  const handlePatchRolledBack = (result: PatchRollbackResult) => {
    setBannerNotice({
      type: 'info',
      text: `Patch rollback completed: ${result.message || 'Original source restored.'}`,
    });
  };

  // Filtered Findings
  const filteredFindings = useMemo(() => {
    if (!reviewData?.findings) return [];

    return reviewData.findings.filter((finding) => {
      const matchSeverity =
        selectedSeverity === 'all' ||
        finding.severity.toLowerCase() === selectedSeverity.toLowerCase();

      const matchPriority =
        selectedPriority === 'all' ||
        finding.priority.toLowerCase().startsWith(selectedPriority.toLowerCase());

      const matchCategory =
        selectedCategory === 'all' ||
        finding.category.toLowerCase() === selectedCategory.toLowerCase();

      const matchSearch =
        !searchQuery.trim() ||
        finding.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        finding.file_path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        finding.description.toLowerCase().includes(searchQuery.toLowerCase());

      return matchSeverity && matchPriority && matchCategory && matchSearch;
    });
  }, [reviewData, selectedSeverity, selectedPriority, selectedCategory, searchQuery]);

  // Risk styling helpers
  const getRiskColor = (risk: string) => {
    switch (risk?.toLowerCase()) {
      case 'critical':
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      case 'high':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case 'medium':
        return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      case 'low':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      default:
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
    }
  };

  const getPriorityBadge = (priority: string) => {
    if (priority.startsWith('P0')) {
      return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    }
    if (priority.startsWith('P1')) {
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    }
    if (priority.startsWith('P2')) {
      return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
    }
    return 'bg-slate-500/20 text-slate-300 border-slate-500/40';
  };

  const getSeverityBadge = (severity: SeverityLevel | string) => {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return 'bg-rose-950/40 text-rose-300 border-rose-500/40';
      case 'high':
        return 'bg-amber-950/40 text-amber-300 border-amber-500/40';
      case 'medium':
        return 'bg-yellow-950/40 text-yellow-300 border-yellow-500/40';
      default:
        return 'bg-blue-950/40 text-blue-300 border-blue-500/40';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner Notice */}
      {bannerNotice && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs font-mono animate-in fade-in ${
            bannerNotice.type === 'success'
              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
              : bannerNotice.type === 'error'
              ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
              : 'bg-indigo-950/30 border-indigo-500/40 text-indigo-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerNotice.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {bannerNotice.type === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" />}
            {bannerNotice.type === 'info' && <Info className="w-4 h-4 shrink-0" />}
            <span>{bannerNotice.text}</span>
          </div>
          <button
            onClick={() => setBannerNotice(null)}
            className="text-slate-400 hover:text-slate-200"
          >
            &times;
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.04] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-black text-white font-heading tracking-wider uppercase">
              AI CODE REVIEW & PATCH STUDIO
            </h1>
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] border border-[#B7FF55]/30">
              ACTIVE
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
            Automated Git diff inspection, prioritized vulnerability detection, and verified atomic patch workflows.
          </p>
        </div>

        {/* Repository Selector Dropdown */}
        <RepositorySelector showIndexButton />
      </div>

      {selectedRepository && selectedRepository.indexingStatus !== 'indexed' && (
        <div className="p-3.5 rounded-2xl bg-[#FF9F1C]/10 border border-[#FF9F1C]/25 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#FF9F1C]">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              <strong>{selectedRepository.name}</strong> is imported ({selectedRepository.fileCount} files) and not yet vector-indexed. Diff review works immediately, or click <strong>Index Repo</strong> above for full RAG indexing.
            </span>
          </div>
        </div>
      )}

      {/* Main Diff Submission Card */}
      <div className="rounded-[26px] border border-white/[0.06] bg-[#18181B] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#B7FF55]" />
            <span className="text-xs font-heading font-black uppercase tracking-widest text-zinc-300">
              Git Diff Submission
            </span>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-zinc-400 font-mono">Load Presets:</span>
            <button
              onClick={() => setDiffInput(SAMPLE_DIFF_SECURITY)}
              className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#131315] hover:bg-[#222226] text-[#FF5C5C] border border-[#FF5C5C]/20 transition-colors cursor-pointer"
            >
              SQL Injection (Security)
            </button>
            <button
              onClick={() => setDiffInput(SAMPLE_DIFF_BUG)}
              className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#131315] hover:bg-[#222226] text-[#FF9F1C] border border-[#FF9F1C]/20 transition-colors cursor-pointer"
            >
              Auth Token (Bug)
            </button>
            <button
              onClick={() => setDiffInput(SAMPLE_DIFF_PERFORMANCE)}
              className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#131315] hover:bg-[#222226] text-blue-400 border border-blue-500/20 transition-colors cursor-pointer"
            >
              N+1 Dups (Perf)
            </button>

            {/* File Upload Button */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".diff,.patch,.txt"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-[11px] font-mono px-3 py-1 rounded-full bg-[#1F1F23] hover:bg-[#2B2B30] text-[#B7FF55] border border-white/5 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>Upload Diff</span>
            </button>
          </div>
        </div>

        {/* Diff Textarea */}
        <div className="relative">
          <textarea
            value={diffInput}
            onChange={(e) => setDiffInput(e.target.value)}
            rows={8}
            placeholder="Paste unified git diff here (e.g. diff --git a/app.py b/app.py)..."
            className="w-full rounded-2xl bg-[#0F0F11] border border-white/5 p-4 font-mono text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-[#B7FF55] leading-relaxed transition-all resize-y"
          />
          <div className="absolute right-3 bottom-3 text-[10px] font-mono text-zinc-400 bg-[#18181B] px-2 py-0.5 rounded-full border border-white/5">
            {diffInput.split('\n').length} lines • {diffInput.length} chars
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
          <input
            type="text"
            value={repoContext}
            onChange={(e) => setRepoContext(e.target.value)}
            placeholder="Optional context (e.g. 'Authentication module refactoring')"
            className="w-full sm:w-80 rounded-full bg-[#0F0F11] border border-white/5 px-4 py-2 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-[#B7FF55] font-mono"
          />

          <button
            onClick={handleStartReview}
            disabled={isReviewing || !selectedRepoId || !diffInput.trim()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] text-black text-xs font-heading font-bold shadow-[0_0_16px_rgba(183,255,85,0.35)] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isReviewing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-black" />
                <span>Analyzing Diff with AI...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-black fill-current" />
                <span>Start AI Code Review</span>
              </>
            )}
          </button>
        </div>

        {/* Error Message */}
        {reviewError && (
          <div className="p-3.5 rounded-2xl bg-[#FF5C5C]/10 border border-[#FF5C5C]/20 text-[#FF5C5C] text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#FF5C5C] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block font-mono">Review Error:</span>
              <span>{reviewError}</span>
            </div>
          </div>
        )}
      </div>

      {/* Review Results */}
      {reviewData && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Review Summary Bar */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Overall Risk Card */}
            <div
              className={`p-4 rounded-xl border flex items-center justify-between ${getRiskColor(
                reviewData.overall_risk
              )}`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider block opacity-80">
                  Overall Risk Level
                </span>
                <span className="text-xl font-bold font-mono uppercase">
                  {reviewData.overall_risk}
                </span>
              </div>
              <ShieldAlert className="w-8 h-8 opacity-70" />
            </div>

            {/* Total Findings Card */}
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 text-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                  Total Findings
                </span>
                <span className="text-xl font-bold font-mono text-slate-100">
                  {reviewData.total_findings}
                </span>
              </div>
              <FileCheck className="w-7 h-7 text-indigo-400" />
            </div>

            {/* Severity Breakdown */}
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 col-span-1 md:col-span-2 flex items-center justify-between gap-2">
              <div className="text-center px-2">
                <span className="text-[10px] font-mono text-rose-400 uppercase block">Critical</span>
                <span className="text-base font-bold font-mono text-rose-300">
                  {reviewData.severity_summary?.critical || 0}
                </span>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div className="text-center px-2">
                <span className="text-[10px] font-mono text-amber-400 uppercase block">High</span>
                <span className="text-base font-bold font-mono text-amber-300">
                  {reviewData.severity_summary?.high || 0}
                </span>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div className="text-center px-2">
                <span className="text-[10px] font-mono text-yellow-400 uppercase block">Medium</span>
                <span className="text-base font-bold font-mono text-yellow-300">
                  {reviewData.severity_summary?.medium || 0}
                </span>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div className="text-center px-2">
                <span className="text-[10px] font-mono text-blue-400 uppercase block">Low</span>
                <span className="text-base font-bold font-mono text-blue-300">
                  {reviewData.severity_summary?.low || 0}
                </span>
              </div>
            </div>
          </div>

          {/* AI Executive Summary Card */}
          {reviewData.review_summary && (
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-300 mb-1">
                  Executive Review Summary
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                  {reviewData.review_summary}
                </p>
                {reviewData.files_reviewed !== undefined && (
                  <div className="mt-2 text-[11px] font-mono text-slate-500 flex items-center gap-3">
                    <span>Files Reviewed: {reviewData.files_reviewed}</span>
                    <span>Added Lines: +{reviewData.total_added_lines || 0}</span>
                    <span>Deleted Lines: -{reviewData.total_deleted_lines || 0}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />

              {/* Severity Filter */}
              <select
                value={selectedSeverity}
                onChange={(e) => setSelectedSeverity(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300 font-mono focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              {/* Priority Filter */}
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300 font-mono focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All Priorities</option>
                <option value="P0">P0 - Immediate</option>
                <option value="P1">P1 - High</option>
                <option value="P2">P2 - Normal</option>
                <option value="P3">P3 - Low</option>
              </select>

              {/* Category Filter */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300 font-mono focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All Categories</option>
                <option value="security">Security</option>
                <option value="bug">Bug</option>
                <option value="performance">Performance</option>
                <option value="code_quality">Code Quality</option>
                <option value="reliability">Reliability</option>
              </select>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search findings..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          {/* Findings List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-1">
              <span>
                Showing {filteredFindings.length} of {reviewData.findings.length} Finding(s)
              </span>
            </div>

            {filteredFindings.length === 0 ? (
              <div className="p-12 text-center rounded-2xl border border-slate-800/80 bg-slate-900/20 space-y-2">
                <FileCheck className="w-8 h-8 text-slate-600 mx-auto" />
                <h4 className="text-sm font-semibold text-slate-300">No findings matched</h4>
                <p className="text-xs text-slate-500">
                  Try adjusting the severity or priority filters above.
                </p>
              </div>
            ) : (
              filteredFindings.map((finding, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-3.5 hover:border-slate-700/80 transition-all shadow-md"
                >
                  {/* Finding Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Priority Label */}
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-semibold border ${getPriorityBadge(
                          finding.priority
                        )}`}
                      >
                        {finding.priority}
                      </span>

                      {/* Severity Label */}
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-semibold border uppercase ${getSeverityBadge(
                          finding.severity
                        )}`}
                      >
                        {finding.severity}
                      </span>

                      {/* Category Label */}
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700/60 uppercase">
                        {finding.category}
                      </span>

                      {/* Confidence & Score */}
                      <span className="text-[10px] font-mono text-slate-400">
                        Score: <span className="text-indigo-400 font-semibold">{finding.priority_score}</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Conf:{' '}
                        <span className="text-emerald-400 font-semibold">
                          {Math.round(finding.confidence * 100)}%
                        </span>
                      </span>
                    </div>

                    {/* File and Line Reference */}
                    <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                      <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                      <span className="text-slate-300 font-medium">{finding.file_path}</span>
                      {finding.line_number && (
                        <span className="text-slate-500">:L{finding.line_number}</span>
                      )}
                    </div>
                  </div>

                  {/* Finding Title & Description */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">{finding.title}</h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {finding.description}
                    </p>
                  </div>

                  {/* Recommendation Box */}
                  {finding.recommendation && (
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-semibold block">
                        Remediation Recommendation:
                      </span>
                      <p className="text-slate-300 font-mono text-[11px] leading-relaxed">
                        {finding.recommendation}
                      </p>
                    </div>
                  )}

                  {/* Action Row */}
                  <div className="flex items-center justify-end pt-1">
                    <button
                      onClick={() => handleGeneratePatch(finding, idx)}
                      disabled={isGeneratingPatch && patchFindingIndex === idx}
                      className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 shadow-md shadow-indigo-950/40 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isGeneratingPatch && patchFindingIndex === idx ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Generating & Validating Patch...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Generate Patch</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Empty State when no review run yet */}
      {!reviewData && !isReviewing && (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/10 space-y-3">
          <Code2 className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-base font-semibold text-slate-200">
            No Active Review Session
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Select an indexed repository above, paste or upload your Git diff, and click{' '}
            <strong className="text-indigo-400">Start AI Code Review</strong> to identify bugs, security vulnerabilities, and generate atomic verified patches.
          </p>
        </div>
      )}

      {/* Patch Preview & Verification Modal */}
      {activePatch && (
        <PatchPreviewModal
          isOpen={isPatchModalOpen}
          onClose={() => setIsPatchModalOpen(false)}
          repositoryId={selectedRepoId || ''}
          patch={activePatch}
          validation={activeValidation}
          isValidating={isValidatingPatch}
          onValidationChange={(val) => setActiveValidation(val)}
          onPatchApplied={handlePatchApplied}
          onPatchRolledBack={handlePatchRolledBack}
        />
      )}
    </div>
  );
};
