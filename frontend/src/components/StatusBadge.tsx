import React from 'react';
import type { ConnectionStatus } from '../types/health';

interface StatusBadgeProps {
  status: ConnectionStatus;
  latencyMs?: number | null;
  showText?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  latencyMs,
  showText = true,
}) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'connected':
        return {
          label: 'API Online',
          bg: 'bg-emerald-500/10',
          text: 'text-emerald-400',
          border: 'border-emerald-500/30',
          dot: 'bg-emerald-500',
          ping: 'bg-emerald-400',
        };
      case 'checking':
        return {
          label: 'Connecting...',
          bg: 'bg-amber-500/10',
          text: 'text-amber-400',
          border: 'border-amber-500/30',
          dot: 'bg-amber-500',
          ping: 'bg-amber-400',
        };
      case 'disconnected':
      case 'error':
      default:
        return {
          label: 'API Offline',
          bg: 'bg-rose-500/10',
          text: 'text-rose-400',
          border: 'border-rose-500/30',
          dot: 'bg-rose-500',
          ping: 'bg-rose-400',
        };
    }
  };

  const config = getStatusConfig();

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-mono font-medium border ${config.bg} ${config.text} ${config.border} transition-all`}
    >
      <span className="relative flex h-2 w-2">
        {status === 'connected' && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${config.ping}`}
          />
        )}
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${config.dot}`}
        />
      </span>
      {showText && <span>{config.label}</span>}
      {status === 'connected' && typeof latencyMs === 'number' && (
        <span className="text-slate-400 border-l border-slate-700/60 pl-1.5 ml-0.5">
          {latencyMs}ms
        </span>
      )}
    </div>
  );
};
