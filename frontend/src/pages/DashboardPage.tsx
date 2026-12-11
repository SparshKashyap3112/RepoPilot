import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MoreHorizontal,
  FolderGit2,
  Grid,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  GitBranch,
  ShieldCheck,
  Bot,
  CheckCircle2,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { analyticsService } from '../services/analyticsService';
import type { HealthReport, TechnicalDebtReport } from '../types/analytics';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { repositories, selectedRepoId, setSelectedRepoId } = useRepository();

  const [dateFilter, setDateFilter] = useState('Now');
  const [viewFilter, setViewFilter] = useState('All');
  const [healthData, setHealthData] = useState<HealthReport | null>(null);
  const [debtData, setDebtData] = useState<TechnicalDebtReport | null>(null);
  const [activeCapsule, setActiveCapsule] = useState<string | null>(null);

  useEffect(() => {
    setHealthData(null);
    setDebtData(null);
    if (selectedRepoId) {
      analyticsService
        .getHealth(selectedRepoId)
        .then((res) => setHealthData(res))
        .catch(() => {});
      analyticsService
        .getTechDebt(selectedRepoId)
        .then((res) => setDebtData(res))
        .catch(() => {});
    }
  }, [selectedRepoId]);

  // Dot matrix columns for Card 2
  const dotMatrix = [
    ['lime', 'lime', 'orange', 'white', 'lime', 'orange', 'lime', 'white', 'lime', 'orange', 'lime', 'white'],
    ['white', 'lime', 'lime', 'orange', 'white', 'lime', 'lime', 'orange', 'white', 'lime', 'lime', 'orange'],
    ['orange', 'white', 'lime', 'lime', 'orange', 'white', 'lime', 'lime', 'orange', 'white', 'lime', 'lime'],
    ['lime', 'orange', 'white', 'lime', 'lime', 'orange', 'white', 'lime', 'lime', 'orange', 'white', 'lime'],
    ['white', 'lime', 'orange', 'white', 'lime', 'orange', 'white', 'lime', 'orange', 'white', 'lime', 'orange'],
  ];

  // Vertical capsules for Card 3 (Module Performance)
  const verticalCapsules = [
    { id: 'c1', x: '12%', topVal: 52, topColor: 'white', bottomVal: 81, bottomColor: 'orange' },
    { id: 'c2', x: '24%', topVal: 96, topColor: 'lime', bottomVal: 25, bottomColor: 'orange' },
    { id: 'c3', x: '36%', topVal: 48, topColor: 'lime', bottomVal: 51, bottomColor: 'white' },
    { id: 'c4', x: '48%', topVal: 80, topColor: 'lime', bottomVal: 49, bottomColor: 'orange' },
    { id: 'c5', x: '60%', topVal: 34, topColor: 'orange', bottomVal: 67, bottomColor: 'lime' },
    { id: 'c6', x: '72%', topVal: 92, topColor: 'lime', bottomVal: 28, bottomColor: 'white' },
    { id: 'c7', x: '84%', topVal: 84, topColor: 'orange', bottomVal: 20, bottomColor: 'orange' },
    { id: 'c8', x: '94%', topVal: 36, topColor: 'white', bottomVal: 72, bottomColor: 'orange' },
  ];

  // Timeline events for Card 4 (Projects Timeline)
  const timelineEvents = [
    {
      date: '30.09',
      color: 'lime',
      leftPercent: 18,
      widthPercent: 32,
      value: 16,
      label: 'Security & AST Review Completed',
      icon: ShieldCheck,
    },
    {
      date: '29.09',
      color: 'orange',
      leftPercent: 55,
      widthPercent: 36,
      value: 29,
      label: 'Patch Approval Pending',
      icon: Terminal,
    },
    {
      date: '28.09',
      color: 'white',
      leftPercent: 24,
      widthPercent: 35,
      value: 15,
      label: 'Autonomous Coding Agent Run',
      icon: Bot,
    },
    {
      date: '27.09',
      color: 'lime',
      leftPercent: 30,
      widthPercent: 38,
      value: 21,
      label: 'Full Test Suite Verified (Pytest)',
      icon: CheckCircle2,
    },
    {
      date: '26.09',
      color: 'white',
      leftPercent: 18,
      widthPercent: 24,
      value: 10,
      label: 'RAG Embeddings Chunked',
      icon: Sparkles,
    },
    {
      date: '25.09',
      color: 'orange',
      leftPercent: 32,
      widthPercent: 23,
      value: 15,
      label: 'Dependencies Audit Warning',
      icon: GitBranch,
    },
    {
      date: '24.09',
      color: 'lime',
      leftPercent: 44,
      widthPercent: 45,
      value: 19,
      label: 'Architecture Mapping Finalized',
      icon: FolderGit2,
    },
    {
      date: '23.09',
      color: 'white',
      leftPercent: 38,
      widthPercent: 22,
      value: 8,
      label: 'Repository Ingestion & Index',
      icon: FolderGit2,
    },
  ];

  return (
    <div className="space-y-7 pb-10">
      {/* 4.1 Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-white font-heading tracking-wider uppercase">
            REPOPILOT OVERVIEW
          </h1>
          <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
            Your intelligent development workspace.
          </p>
        </div>

        {/* Top Right Rounded Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Filter */}
          <div className="relative">
            <button
              onClick={() => setDateFilter(dateFilter === 'Now' ? 'Week' : 'Now')}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#18181B] border border-white/5 hover:border-white/10 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
            >
              <span>Date: {dateFilter}</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>
          </div>

          {/* Repo Selector */}
          <div className="relative">
            <select
              value={selectedRepoId || ''}
              onChange={(e) => setSelectedRepoId(e.target.value || null)}
              className="appearance-none bg-[#18181B] border border-white/5 hover:border-white/10 px-4 py-2 pr-8 rounded-full text-xs font-semibold text-zinc-300 focus:outline-none transition-colors cursor-pointer"
            >
              {repositories.length === 0 ? (
                <option value="">Repo: No Repositories</option>
              ) : (
                repositories.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    Repo: {repo.name} ({repo.importSource.toUpperCase()})
                  </option>
                ))
              )}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* View Filter */}
          <div className="relative">
            <button
              onClick={() => setViewFilter(viewFilter === 'All' ? 'Active' : 'All')}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#18181B] border border-white/5 hover:border-white/10 text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
            >
              <span>Filter: {viewFilter}</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>
          </div>

          {/* View Options Toggle Pill */}
          <button
            onClick={() => navigate('/analytics')}
            className="w-9 h-9 rounded-full bg-[#18181B] border border-white/5 hover:border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer"
            title="Toggle Detailed Analytics"
          >
            <Grid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Asymmetric Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Top Row: Two Cards side-by-side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Card 1: Code Quality */}
            <div className="rounded-[26px] bg-[#18181B] border border-white/[0.06] p-6 space-y-5 hover:border-white/10 transition-colors relative overflow-hidden">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-heading font-black tracking-widest text-zinc-300 uppercase">
                  CODE QUALITY
                </h3>
                <button
                  onClick={() => navigate('/analytics')}
                  className="text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#B7FF55] font-bold">
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>{healthData?.health_score ? `${healthData.health_score}%` : '84,5%'}</span>
                  </div>
                  <div className="text-2xl font-black text-white font-heading mt-0.5 tracking-tight">
                    {healthData?.grade ? `Grade ${healthData.grade}` : 'Grade A'}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-medium mt-1">Maintainability</div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#FF9F1C] font-bold">
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>{debtData?.debt_rating ? debtData.debt_rating : '1,2%'}</span>
                  </div>
                  <div className="text-2xl font-black text-white font-heading mt-0.5 tracking-tight">
                    {debtData?.estimated_effort_hours !== undefined
                      ? `${debtData.estimated_effort_hours}h`
                      : '0.8h'}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-medium mt-1">Remediation</div>
                </div>
              </div>

              {/* Dual-Line Sparkline Chart (matching reference) */}
              <div className="pt-2">
                <svg className="w-full h-20 overflow-visible" viewBox="0 0 300 80">
                  {/* Subtle Gridlines */}
                  <line x1="0" y1="20" x2="300" y2="20" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
                  <line x1="0" y1="45" x2="300" y2="45" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
                  <line x1="0" y1="70" x2="300" y2="70" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />

                  {/* Lime Line */}
                  <path
                    d="M 0 55 Q 50 75 100 40 T 200 48 T 300 15"
                    fill="none"
                    stroke="#B7FF55"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="drop-shadow-[0_0_8px_rgba(183,255,85,0.4)]"
                  />

                  {/* Orange Line */}
                  <path
                    d="M 0 30 Q 60 15 120 50 T 220 30 T 300 60"
                    fill="none"
                    stroke="#FF9F1C"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="drop-shadow-[0_0_8px_rgba(255,159,28,0.4)]"
                  />
                </svg>
              </div>
            </div>

            {/* Card 2: Code Review & Findings */}
            <div className="rounded-[26px] bg-[#18181B] border border-white/[0.06] p-6 space-y-5 hover:border-white/10 transition-colors relative overflow-hidden">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-heading font-black tracking-widest text-zinc-300 uppercase">
                  CODE REVIEW & FINDINGS
                </h3>
                <button
                  onClick={() => navigate('/review')}
                  className="text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#B7FF55] font-bold">
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>2,8%</span>
                  </div>
                  <div className="text-2xl font-black text-white font-heading mt-0.5 tracking-tight">
                    98.4%
                  </div>
                  <div className="text-[11px] text-zinc-400 font-medium mt-1">Passing Code</div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#FF9F1C] font-bold">
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>3,2%</span>
                  </div>
                  <div className="text-2xl font-black text-white font-heading mt-0.5 tracking-tight">
                    {debtData?.severity_breakdown?.high || 0} Critical
                  </div>
                  <div className="text-[11px] text-zinc-400 font-medium mt-1">P0/P1 Risks</div>
                </div>
              </div>

              {/* Dot Matrix Visualization (matching reference) */}
              <div className="pt-2 flex flex-col gap-2">
                {dotMatrix.map((row, rIdx) => (
                  <div key={rIdx} className="flex justify-between items-center px-1">
                    {row.map((color, cIdx) => (
                      <span
                        key={cIdx}
                        className={`w-2.5 h-2.5 rounded-full transition-transform hover:scale-125 duration-150 ${
                          color === 'lime'
                            ? 'bg-[#B7FF55] shadow-[0_0_6px_rgba(183,255,85,0.4)]'
                            : color === 'orange'
                            ? 'bg-[#FF9F1C] shadow-[0_0_6px_rgba(255,159,28,0.4)]'
                            : 'bg-white/80'
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Wide Capsule Chart (Module Performance) */}
          <div className="rounded-[26px] bg-[#18181B] border border-white/[0.06] p-7 space-y-6 hover:border-white/10 transition-colors">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-heading font-black tracking-widest text-zinc-300 uppercase">
                MODULE PERFORMANCE & HEALTH
              </h3>
              <button
                onClick={() => navigate('/analytics')}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            {/* Vertical Capsules Chart Container */}
            <div className="relative h-56 w-full flex items-center justify-between px-2 pt-2">
              {/* Vertical Dotted Axis Lines */}
              {verticalCapsules.map((col) => (
                <div
                  key={col.id}
                  className="flex-1 flex flex-col items-center justify-center relative h-full"
                >
                  {/* Dotted axis line */}
                  <div className="absolute top-0 bottom-0 w-px border-l border-dashed border-white/10 z-0" />

                  {/* Top Capsule */}
                  <div
                    onMouseEnter={() => setActiveCapsule(`${col.id}-top`)}
                    onMouseLeave={() => setActiveCapsule(null)}
                    className={`z-10 w-8 sm:w-10 rounded-full flex items-center justify-center font-bold text-xs font-heading text-black transition-all cursor-pointer shadow-lg mb-2 ${
                      col.topColor === 'lime'
                        ? 'bg-[#B7FF55] h-20 shadow-[0_0_12px_rgba(183,255,85,0.3)]'
                        : col.topColor === 'orange'
                        ? 'bg-[#FF9F1C] h-16 shadow-[0_0_12px_rgba(255,159,28,0.3)]'
                        : 'bg-white h-14'
                    } ${activeCapsule === `${col.id}-top` ? 'scale-110 ring-2 ring-white' : ''}`}
                  >
                    {col.topVal}
                  </div>

                  {/* Bottom Capsule */}
                  <div
                    onMouseEnter={() => setActiveCapsule(`${col.id}-bottom`)}
                    onMouseLeave={() => setActiveCapsule(null)}
                    className={`z-10 w-8 sm:w-10 rounded-full flex items-center justify-center font-bold text-xs font-heading text-black transition-all cursor-pointer shadow-lg ${
                      col.bottomColor === 'lime'
                        ? 'bg-[#B7FF55] h-18 shadow-[0_0_12px_rgba(183,255,85,0.3)]'
                        : col.bottomColor === 'orange'
                        ? 'bg-[#FF9F1C] h-20 shadow-[0_0_12px_rgba(255,159,28,0.3)]'
                        : 'bg-white h-14'
                    } ${activeCapsule === `${col.id}-bottom` ? 'scale-110 ring-2 ring-white' : ''}`}
                  >
                    {col.bottomVal}
                  </div>
                </div>
              ))}
            </div>

            {/* Legend at bottom */}
            <div className="flex flex-wrap items-center justify-between pt-4 border-t border-white/[0.04] text-xs font-medium text-zinc-400">
              <div className="flex items-center gap-5">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-white" />
                  <span>Monitored</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B7FF55]" />
                  <span>Valid / Healthy</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF9F1C]" />
                  <span>Warnings</span>
                </span>
              </div>
              <div className="text-zinc-300 font-heading font-semibold">Total: 1,012</div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols on lg) - Large Development Timeline Card */}
        <div className="lg:col-span-5">
          <div className="rounded-[26px] bg-[#18181B] border border-white/[0.06] p-7 space-y-6 hover:border-white/10 transition-colors h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs font-heading font-black tracking-widest text-zinc-300 uppercase">
                  DEVELOPMENT TIMELINE
                </h3>
                <button
                  onClick={() => navigate('/agents')}
                  className="text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              {/* Timeline Grid with Dates on Left and Horizontal Capsule Bars */}
              <div className="space-y-4 relative py-2">
                {timelineEvents.map((evt, idx) => {
                  const Icon = evt.icon;
                  return (
                    <div key={idx} className="flex items-center gap-3">
                      {/* Date label */}
                      <span className="w-12 text-[11px] font-heading font-bold text-zinc-400">
                        {evt.date}
                      </span>

                      {/* Bar Track */}
                      <div className="flex-1 relative h-9 flex items-center bg-[#131315] rounded-full px-1 border border-white/[0.03]">
                        {/* Horizontal Rounded Capsule Bar */}
                        <div
                          style={{
                            left: `${evt.leftPercent}%`,
                            width: `${evt.widthPercent}%`,
                          }}
                          className={`absolute top-1 bottom-1 rounded-full flex items-center justify-between px-3 text-black text-xs font-heading font-bold shadow-md cursor-pointer transition-transform hover:scale-[1.02] ${
                            evt.color === 'lime'
                              ? 'bg-[#B7FF55] shadow-[0_0_12px_rgba(183,255,85,0.35)]'
                              : evt.color === 'orange'
                              ? 'bg-[#FF9F1C] shadow-[0_0_12px_rgba(255,159,28,0.35)]'
                              : 'bg-white'
                          }`}
                          title={evt.label}
                        >
                          <div className="w-5 h-5 rounded-full bg-black/20 flex items-center justify-center">
                            <Icon className="w-3 h-3 text-black" />
                          </div>
                          <span>{evt.value}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* X-Axis Numbers */}
                <div className="flex items-center justify-between pl-14 pr-2 pt-2 text-[11px] font-heading font-medium text-zinc-500">
                  <span>0</span>
                  <span>5</span>
                  <span>10</span>
                  <span>15</span>
                  <span>20</span>
                  <span>25</span>
                  <span>30</span>
                </div>
              </div>
            </div>

            {/* Bottom Legend */}
            <div className="flex flex-wrap items-center justify-between pt-4 border-t border-white/[0.04] text-xs font-medium text-zinc-400">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B7FF55]" />
                  <span>Completed</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF9F1C]" />
                  <span>Pending</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-white" />
                  <span>Agent Task</span>
                </span>
              </div>
              <div className="text-zinc-300 font-heading font-semibold">Total: 284</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
