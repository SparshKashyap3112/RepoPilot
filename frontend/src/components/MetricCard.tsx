import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  badge?: string;
  accentColor?: 'indigo' | 'blue' | 'emerald' | 'amber';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  accentColor = 'indigo',
}) => {
  const colorMap = {
    indigo: {
      border: 'border-indigo-500/20 hover:border-indigo-500/40',
      bg: 'from-indigo-950/20 to-slate-900/60',
      iconBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      badge: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30',
    },
    blue: {
      border: 'border-blue-500/20 hover:border-blue-500/40',
      bg: 'from-blue-950/20 to-slate-900/60',
      iconBg: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      badge: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
    },
    emerald: {
      border: 'border-emerald-500/20 hover:border-emerald-500/40',
      bg: 'from-emerald-950/20 to-slate-900/60',
      iconBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    },
    amber: {
      border: 'border-amber-500/20 hover:border-amber-500/40',
      bg: 'from-amber-950/20 to-slate-900/60',
      iconBg: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      badge: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    },
  };

  const scheme = colorMap[accentColor];

  return (
    <div
      className={`relative p-5 rounded-xl border bg-gradient-to-b ${scheme.bg} ${scheme.border} backdrop-blur-sm transition-all duration-200 shadow-lg shadow-black/20`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400 tracking-wide uppercase font-mono">
            {title}
          </p>
          <h3 className="text-2xl font-bold text-white tracking-tight mt-1.5 font-sans">
            {value}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-1 font-sans">{subtitle}</p>
          )}
        </div>
        <div className={`p-2.5 rounded-lg border ${scheme.iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {badge && (
        <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between">
          <span
            className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${scheme.badge}`}
          >
            {badge}
          </span>
        </div>
      )}
    </div>
  );
};
