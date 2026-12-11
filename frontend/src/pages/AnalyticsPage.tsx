import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  FolderGit2,
  RefreshCw,
  Loader2,
  AlertTriangle,
  Layers,
  Package,
  Wrench,
  CheckCircle2,
  Sparkles,
  Info,
  Clock,
  ArrowRight,
  FileCode,
  ListFilter,
  Check,
  Copy,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { RepositorySelector } from '../components/RepositorySelector';
import { analyticsService } from '../services/analyticsService';
import type {
  HealthReport,
  TechnicalDebtReport,
  DependencyReport,
  ArchitectureReport,
  EngineeringRecommendation,
} from '../types/analytics';

export const AnalyticsPage: React.FC = () => {
  const { repositories, selectedRepoId, selectedRepository, setSelectedRepoId } = useRepository();

  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [activeTab, setActiveTab] = useState<
    'overview' | 'debt' | 'dependencies' | 'architecture' | 'recommendations'
  >('overview');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthReport | null>(null);
  const [techDebt, setTechDebt] = useState<TechnicalDebtReport | null>(null);
  const [dependencies, setDependencies] = useState<DependencyReport | null>(null);
  const [architecture, setArchitecture] = useState<ArchitectureReport | null>(null);
  const [recommendations, setRecommendations] = useState<EngineeringRecommendation[]>([]);

  const [debtFilter, setDebtFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const runFullAudit = useCallback(async (repoId: string) => {
    setLoading(true);
    setError(null);
    setHealth(null);
    setTechDebt(null);
    setDependencies(null);
    setArchitecture(null);
    setRecommendations([]);
    try {
      const data = await analyticsService.getFullSuite(repoId);
      setHealth(data.health);
      setTechDebt(data.tech_debt);
      setDependencies(data.dependencies);
      setArchitecture(data.architecture);
      setRecommendations(data.recommendations);
    } catch (err) {
      console.error('Audit failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to complete repository analysis.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'single' && selectedRepoId) {
      runFullAudit(selectedRepoId);
    } else if (!selectedRepoId) {
      setHealth(null);
      setTechDebt(null);
      setDependencies(null);
      setArchitecture(null);
      setRecommendations([]);
      setError(null);
    }
  }, [selectedRepoId, viewMode, runFullAudit]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      case 'B':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'C':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case 'D':
        return 'text-orange-400 bg-orange-500/10 border-orange-500/30';
      default:
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'P0':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'P1':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'P2':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      default:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  };

  const filteredDebtItems = techDebt?.items.filter((item) => {
    if (debtFilter === 'all') return true;
    return item.severity.toLowerCase() === debtFilter;
  }) || [];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.04] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-black text-white font-heading tracking-wider uppercase">
              ENGINEERING & ARCHITECTURE ANALYTICS
            </h1>
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] border border-[#B7FF55]/30">
              ACTIVE
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
            Automated codebase health scoring, technical debt triage, and architecture intelligence.
          </p>
        </div>

        {/* Repository Selector & Refresh */}
        <div className="flex items-center gap-3 flex-wrap">
          <RepositorySelector
            allowAllOption
            allSelected={viewMode === 'all'}
            onSelectAll={() => setViewMode('all')}
            onSelectRepo={() => setViewMode('single')}
          />

          {viewMode === 'single' && (
            <button
              onClick={() => selectedRepository && runFullAudit(selectedRepository.id)}
              disabled={loading || !selectedRepository}
              className="flex items-center gap-2 px-5 py-2 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] disabled:opacity-50 text-black text-xs font-heading font-bold shadow-[0_0_15px_rgba(183,255,85,0.3)] transition-all cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-black" />
              )}
              <span>Run Audit</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'all' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl border border-white/[0.06] bg-[#18181B]">
              <div className="text-[10px] font-mono text-zinc-400 uppercase">Connected Repositories</div>
              <div className="text-3xl font-black font-heading text-white mt-1">{repositories.length}</div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">
                {repositories.filter((r) => r.importSource === 'github').length} GitHub •{' '}
                {repositories.filter((r) => r.importSource === 'zip').length} ZIP
              </div>
            </div>
            <div className="p-5 rounded-2xl border border-white/[0.06] bg-[#18181B]">
              <div className="text-[10px] font-mono text-zinc-400 uppercase">Total Source Files</div>
              <div className="text-3xl font-black font-heading text-[#B7FF55] mt-1">
                {repositories.reduce((sum, r) => sum + (r.fileCount || 0), 0).toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">Tracked in central registry</div>
            </div>
            <div className="p-5 rounded-2xl border border-white/[0.06] bg-[#18181B]">
              <div className="text-[10px] font-mono text-zinc-400 uppercase">Indexed Repositories</div>
              <div className="text-3xl font-black font-heading text-white mt-1">
                {repositories.filter((r) => r.indexingStatus === 'indexed').length} / {repositories.length}
              </div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">
                {repositories.reduce((sum, r) => sum + (r.indexedChunkCount || 0), 0).toLocaleString()} vector chunks
              </div>
            </div>
            <div className="p-5 rounded-2xl border border-white/[0.06] bg-[#18181B]">
              <div className="text-[10px] font-mono text-zinc-400 uppercase">Total Local Storage</div>
              <div className="text-3xl font-black font-heading text-[#FF9F1C] mt-1">
                {(repositories.reduce((sum, r) => sum + (r.totalSizeBytes || 0), 0) / (1024 * 1024)).toFixed(1)} MB
              </div>
              <div className="text-xs text-zinc-500 mt-1 font-mono">Across isolated workspaces</div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-[#18181B] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-zinc-300">
                Registered Workspaces
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                Click any repository to run a full quality & architecture audit
              </span>
            </div>
            {repositories.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-400">
                No repositories imported yet.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.04]">
                {repositories.map((repo) => (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => {
                      setSelectedRepoId(repo.id);
                      setViewMode('single');
                    }}
                    className="w-full text-left px-5 py-3.5 hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FolderGit2 className="w-4 h-4 text-[#B7FF55] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-mono font-semibold text-white truncate">{repo.name}</div>
                        <div className="text-[11px] font-mono text-zinc-500">
                          @{repo.owner} • {repo.importSource.toUpperCase()} • {repo.defaultBranch}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono shrink-0">
                      <span className="text-zinc-300">{repo.fileCount} files</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] border ${
                          repo.indexingStatus === 'indexed'
                            ? 'bg-[#B7FF55]/10 text-[#B7FF55] border-[#B7FF55]/30'
                            : 'bg-zinc-800 text-zinc-400 border-white/10'
                        }`}
                      >
                        {(repo.indexingStatus || 'not_indexed').toUpperCase()}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {viewMode === 'single' && (
        <>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FF5C5C]/10 border border-[#FF5C5C]/20 text-[#FF5C5C] text-xs flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-white/[0.04] pb-3">
        {[
          { key: 'overview', label: 'Health Overview', icon: Activity },
          { key: 'debt', label: 'Technical Debt', icon: Wrench, count: techDebt?.total_debt_items },
          { key: 'dependencies', label: 'Dependencies', icon: Package, count: dependencies?.total_dependencies },
          { key: 'architecture', label: 'Architecture & Flow', icon: Layers },
          { key: 'recommendations', label: 'Recommendations', icon: Sparkles, count: recommendations.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#B7FF55] text-black font-bold shadow-[0_0_12px_rgba(183,255,85,0.3)]'
                  : 'bg-[#18181B] text-zinc-400 hover:text-white border border-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${isActive ? 'bg-black/20 text-black' : 'bg-[#131315] text-zinc-400'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loading State */}
      {loading && !health && (
        <div className="p-16 rounded-xl border border-dashed border-slate-800 bg-[#0F1420]/30 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
          <p className="text-sm text-slate-200 font-medium">Running comprehensive engineering audit...</p>
          <p className="text-xs text-slate-400 font-mono">
            Evaluating cyclomatic complexity, code smells, dependency graph, and architecture
          </p>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && health && (
        <div className="space-y-6">
          {/* Top Score Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">HEALTH SCORE</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold border ${getGradeColor(health.grade)}`}>
                  Grade {health.grade}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-white font-mono">{health.health_score}</span>
                <span className="text-xs text-slate-400 font-mono">/ 100</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${health.health_score}%` }}
                />
              </div>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <div className="text-xs font-mono text-slate-400">MAINTAINABILITY</div>
              <div className="text-2xl font-bold text-white font-mono">
                {health.category_scores.maintainability}
                <span className="text-xs text-slate-400 font-normal"> / 100</span>
              </div>
              <p className="text-xs text-slate-400">Based on file sizing and modularity</p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <div className="text-xs font-mono text-slate-400">TESTABILITY</div>
              <div className="text-2xl font-bold text-white font-mono">
                {health.category_scores.testability}
                <span className="text-xs text-slate-400 font-normal"> / 100</span>
              </div>
              <p className="text-xs text-slate-400">Test-to-source file proportion</p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <div className="text-xs font-mono text-slate-400">CODE SIMPLICITY</div>
              <div className="text-2xl font-bold text-white font-mono">
                {health.category_scores.code_simplicity}
                <span className="text-xs text-slate-400 font-normal"> / 100</span>
              </div>
              <p className="text-xs text-slate-400">Low nesting depth and cyclomatic branches</p>
            </div>
          </div>

          {/* Highlights & Telemetry */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                Audit Highlights & Observations
              </h3>
              <div className="space-y-3">
                {health.highlights.map((h, i) => (
                  <div
                    key={i}
                    className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                      h.type === 'warning'
                        ? 'bg-amber-500/10 border-amber-500/20 text-amber-200'
                        : h.type === 'positive'
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'
                        : 'bg-blue-500/10 border-blue-500/20 text-blue-200'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      {h.type === 'warning' && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
                      {h.type === 'positive' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      {h.type === 'info' && <Info className="w-3.5 h-3.5 text-blue-400" />}
                      {h.title}
                    </div>
                    <div className="text-slate-300 pl-5">{h.message}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Metrics Breakdown */}
            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileCode className="w-4 h-4 text-indigo-400" />
                Codebase Metrics
              </h3>
              <div className="space-y-2.5 text-xs font-mono">
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-slate-400">
                  <span>Total Files:</span>
                  <span className="text-slate-200 font-semibold">{health.summary.total_files}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-slate-400">
                  <span>Lines of Code:</span>
                  <span className="text-slate-200 font-semibold">{health.summary.code_lines}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-slate-400">
                  <span>Comment Lines:</span>
                  <span className="text-slate-200 font-semibold">{health.summary.comment_lines}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/60 text-slate-400">
                  <span>Test Files:</span>
                  <span className="text-slate-200 font-semibold">{health.summary.test_files}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-400">
                  <span>Doc / Markdown:</span>
                  <span className="text-slate-200 font-semibold">{health.summary.doc_files}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TECHNICAL DEBT */}
      {activeTab === 'debt' && techDebt && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">TOTAL DEBT ITEMS</span>
              <div className="text-3xl font-extrabold text-white font-mono">{techDebt.total_debt_items}</div>
              <p className="text-xs text-slate-400">
                {techDebt.severity_breakdown.high} High, {techDebt.severity_breakdown.medium} Medium, {techDebt.severity_breakdown.low} Low
              </p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">ESTIMATED REMEDIATION EFFORT</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-white font-mono">{techDebt.estimated_effort_hours}</span>
                <span className="text-xs text-slate-400 font-mono">hours</span>
              </div>
              <p className="text-xs text-slate-400">Estimated engineering hours to remediate debt</p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">MAINTAINABILITY INDEX</span>
              <div className="text-3xl font-extrabold text-white font-mono">
                {techDebt.maintainability_index}
                <span className="text-xs text-slate-400 font-normal"> / 100</span>
              </div>
              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                {techDebt.debt_rating}
              </span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListFilter className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-mono text-slate-400">Filter by Severity:</span>
              {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setDebtFilter(lvl)}
                  className={`px-2.5 py-1 rounded text-xs font-mono capitalize transition-colors ${
                    debtFilter === lvl
                      ? 'bg-indigo-600 text-white font-medium'
                      : 'bg-slate-800/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Debt Items Table */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1420]/60 overflow-hidden">
            {filteredDebtItems.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 font-mono">
                No technical debt items detected for current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {filteredDebtItems.map((item, idx) => (
                  <div key={idx} className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-slate-800/20 transition-colors">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${
                            item.severity === 'High'
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : item.severity === 'Medium'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          }`}
                        >
                          {item.severity}
                        </span>
                        <span className="text-xs font-semibold text-white">{item.type}</span>
                        <span className="text-xs text-slate-400 font-mono">
                          {item.file}:{item.line}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{item.message}</p>
                      <div className="text-xs text-indigo-400 font-mono flex items-center gap-1.5 pt-0.5">
                        <ArrowRight className="w-3 h-3 flex-shrink-0" />
                        <span>Fix: {item.remediation}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DEPENDENCIES */}
      {activeTab === 'dependencies' && dependencies && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">TOTAL PACKAGES</span>
              <div className="text-3xl font-extrabold text-white font-mono">{dependencies.total_dependencies}</div>
              <p className="text-xs text-slate-400">
                {dependencies.production_dependencies} Production, {dependencies.development_dependencies} Dev
              </p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">HYGIENE SCORE</span>
              <div className="text-3xl font-extrabold text-white font-mono">
                {dependencies.hygiene_score}
                <span className="text-xs text-slate-400 font-normal"> / 100</span>
              </div>
              <p className="text-xs text-slate-400">Version pinning and audit risk score</p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">UNPINNED PACKAGES</span>
              <div className="text-3xl font-extrabold text-amber-400 font-mono">
                {dependencies.unpinned_dependencies}
              </div>
              <p className="text-xs text-slate-400">Floating or wildcard version specifiers</p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
              <span className="text-xs font-mono text-slate-400">ECOSYSTEMS</span>
              <div className="text-xs font-mono text-slate-200 pt-1 space-y-1">
                {dependencies.ecosystems.length === 0 ? (
                  <span className="text-slate-500">None detected</span>
                ) : (
                  dependencies.ecosystems.map((eco, i) => (
                    <span key={i} className="inline-block mr-2 px-2 py-0.5 rounded bg-slate-800 text-indigo-300">
                      {eco}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Dependencies List */}
          <div className="rounded-xl border border-slate-800 bg-[#0F1420]/60 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-sm font-semibold text-white">Installed Dependency Inventory</h3>
              <span className="text-xs font-mono text-slate-400">
                Manifests: {dependencies.manifest_files.join(', ') || 'None'}
              </span>
            </div>

            {dependencies.dependencies.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 font-mono">
                No third-party dependencies declared in repository manifests.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80 max-h-96 overflow-y-auto font-mono text-xs">
                {dependencies.dependencies.map((dep, idx) => (
                  <div key={idx} className="p-3.5 flex items-center justify-between hover:bg-slate-800/20">
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                        {dep.ecosystem}
                      </span>
                      <span className="text-white font-medium">{dep.name}</span>
                      <span className="text-slate-400">{dep.version_spec}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {dep.is_unpinned ? (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          Unpinned
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Pinned
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">{dep.category}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ARCHITECTURE & FLOW */}
      {activeTab === 'architecture' && architecture && (
        <div className="space-y-6">
          {/* Architecture Summary */}
          <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-mono text-indigo-400 uppercase tracking-wider">TOPOLOGY PATTERN</span>
              <h2 className="text-lg font-bold text-white mt-0.5">{architecture.architectural_pattern}</h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Modularity Rating: {architecture.modularity_rating} • {architecture.layers.length} Architectural Layers
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">Entrypoints:</span>
              {architecture.entrypoints.map((ep, i) => (
                <span key={i} className="px-2 py-0.5 rounded text-xs font-mono bg-slate-800 text-slate-200">
                  {ep}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive Mermaid Architecture View */}
          <div className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                System Flow & Component Diagram
              </h3>
              <button
                onClick={() => handleCopy(architecture.mermaid_diagram, 'mermaid')}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition-colors"
              >
                {copiedId === 'mermaid' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'mermaid' ? 'Copied' : 'Copy Diagram'}</span>
              </button>
            </div>

            <div className="p-4 rounded-lg bg-[#0A0D14] border border-slate-800 font-mono text-xs text-slate-300 overflow-x-auto whitespace-pre leading-relaxed">
              {architecture.mermaid_diagram}
            </div>
          </div>

          {/* Architectural Layers Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {architecture.layers.map((layer, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-white">{layer.name}</h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/10 text-indigo-400">
                    Layer {idx + 1}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{layer.role}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {layer.technologies.map((tech, ti) => (
                    <span key={ti} className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: RECOMMENDATIONS */}
      {activeTab === 'recommendations' && (
        <div className="space-y-4">
          {recommendations.length === 0 ? (
            <div className="p-12 rounded-xl border border-dashed border-slate-800 bg-[#0F1420]/30 text-center text-slate-400 text-xs font-mono">
              No outstanding engineering recommendations. Codebase meets all quality standards.
            </div>
          ) : (
            recommendations.map((rec) => (
              <div key={rec.id} className="p-5 rounded-xl border border-slate-800 bg-[#0F1420]/60 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold border ${getPriorityBadge(rec.priority)}`}>
                      {rec.priority}
                    </span>
                    <h3 className="text-sm font-bold text-white">{rec.title}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-400">
                      {rec.category}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Effort: {rec.effort}
                  </span>
                </div>

                <p className="text-xs text-slate-300">{rec.description}</p>
                <div className="text-xs text-indigo-300 font-mono">
                  <span className="font-semibold text-slate-400">Impact: </span>
                  {rec.impact}
                </div>

                {rec.action_steps && rec.action_steps.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider font-mono">
                      Action Items
                    </span>
                    <ul className="space-y-1 text-xs text-slate-300 pl-4 list-disc">
                      {rec.action_steps.map((step, si) => (
                        <li key={si}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {rec.code_example && (
                  <div className="pt-2">
                    <div className="p-3 rounded-lg bg-[#0A0D14] border border-slate-800 font-mono text-xs text-slate-300 whitespace-pre overflow-x-auto">
                      {rec.code_example}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};
