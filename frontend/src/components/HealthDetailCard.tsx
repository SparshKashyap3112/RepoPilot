import React, { useState } from 'react';
import {
  Server,
  RefreshCw,
  Cpu,
  Clock,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Terminal,
} from 'lucide-react';
import type { HealthState } from '../types/health';
import { StatusBadge } from './StatusBadge';
import { API_BASE_URL } from '../services/api';

interface HealthDetailCardProps {
  healthState: HealthState;
  onRefresh: () => void;
}

export const HealthDetailCard: React.FC<HealthDetailCardProps> = ({
  healthState,
  onRefresh,
}) => {
  const [showRawJson, setShowRawJson] = useState(false);
  const { data, status, latencyMs, lastChecked, error } = healthState;

  const formatUptime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0F1420]/80 backdrop-blur-md p-6 shadow-xl relative overflow-hidden">
      {/* Subtle glowing accent background */}
      <div className="absolute -top-24 -right-24 w-60 h-60 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-white tracking-tight">
                Backend REST API Connectivity
              </h2>
              <StatusBadge status={status} latencyMs={latencyMs} />
            </div>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              Target:{' '}
              <span className="text-indigo-400">{API_BASE_URL}/api/health</span>
            </p>
          </div>
        </div>

        <button
          onClick={onRefresh}
          disabled={status === 'checking'}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 transition-colors disabled:opacity-50 cursor-pointer w-fit"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${status === 'checking' ? 'animate-spin' : ''}`}
          />
          {status === 'checking' ? 'Probing...' : 'Recheck API'}
        </button>
      </div>

      {/* Main Stats Grid */}
      {status === 'connected' && data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-5">
          <div className="p-3.5 rounded-lg bg-slate-900/50 border border-slate-800/60">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-mono">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span>UPTIME</span>
            </div>
            <p className="text-lg font-semibold text-white font-mono mt-1">
              {formatUptime(data.uptimeSeconds)}
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-900/50 border border-slate-800/60">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-mono">
              <HardDrive className="w-3.5 h-3.5 text-blue-400" />
              <span>HEAP USED</span>
            </div>
            <p className="text-lg font-semibold text-white font-mono mt-1">
              {data.system.memoryUsageMB.heapUsed} MB
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-900/50 border border-slate-800/60">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-mono">
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span>NODE RUNTIME</span>
            </div>
            <p className="text-lg font-semibold text-white font-mono mt-1">
              {data.system.nodeVersion}
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-900/50 border border-slate-800/60">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-mono">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>ENVIRONMENT</span>
            </div>
            <p className="text-lg font-semibold text-white font-mono mt-1 capitalize">
              {data.environment}
            </p>
          </div>
        </div>
      )}

      {/* Error state alert */}
      {status === 'disconnected' && (
        <div className="my-5 p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-sm text-rose-200">
                Cannot reach backend server
              </p>
              <p className="mt-1 text-rose-300/80">
                {error || 'Make sure the backend is running on ' + API_BASE_URL}
              </p>
              <div className="mt-2.5 font-mono text-[11px] bg-black/40 p-2 rounded border border-rose-500/20 text-rose-200">
                cd backend &amp;&amp; npm run dev
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer Info & JSON toggle */}
      <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span>Service: {data ? data.service : 'RepoPilot API'}</span>
          <span>•</span>
          <span>
            Last probed:{' '}
            {lastChecked ? lastChecked.toLocaleTimeString() : 'Never'}
          </span>
        </div>

        <button
          onClick={() => setShowRawJson(!showRawJson)}
          className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 font-mono text-xs transition-colors cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>{showRawJson ? 'Hide Raw Response' : 'Inspect Health Payload'}</span>
          {showRawJson ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Raw JSON inspection collapsible */}
      {showRawJson && (
        <div className="mt-4 pt-3 border-t border-slate-800">
          <div className="rounded-lg bg-black/60 border border-slate-800/80 p-3.5 overflow-x-auto font-mono text-[11px] text-slate-300 max-h-56 leading-relaxed">
            <pre>
              {JSON.stringify(
                data || {
                  error: error || 'No data',
                  status,
                  target: `${API_BASE_URL}/api/health`,
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
