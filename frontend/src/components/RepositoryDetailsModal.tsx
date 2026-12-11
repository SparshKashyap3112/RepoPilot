import React, { useState } from 'react';
import {
  X,
  FolderGit2,
  GitBranch,
  HardDrive,
  FileCode,
  Calendar,
  ExternalLink,
  Terminal,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
} from 'lucide-react';
import type { Repository } from '../types/repository';

interface RepositoryDetailsModalProps {
  repository: Repository | null;
  onClose: () => void;
}

export const RepositoryDetailsModal: React.FC<RepositoryDetailsModalProps> = ({
  repository,
  onClose,
}) => {
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!repository) return null;

  const handleCopyPath = () => {
    navigator.clipboard.writeText(repository.storagePath);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-2xl rounded-[28px] border border-white/10 bg-[#18181B] text-white shadow-2xl overflow-hidden z-10">
        {/* Glow */}
        <div className="absolute top-0 right-0 w-80 h-40 bg-[#B7FF55]/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#222226] border border-white/10 text-[#B7FF55]">
              <FolderGit2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white font-heading tracking-tight">{repository.name}</h2>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    repository.importSource === 'github'
                      ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {repository.importSource.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Owner: @{repository.owner} • ID: {repository.id}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Description */}
          {repository.description && (
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 leading-relaxed font-sans">
              {repository.description}
            </div>
          )}

          {/* Metric cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/70">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono">
                <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                <span>FILES</span>
              </div>
              <p className="text-base font-bold text-white font-mono mt-1">
                {repository.fileCount.toLocaleString()}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/70">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono">
                <HardDrive className="w-3.5 h-3.5 text-blue-400" />
                <span>TOTAL SIZE</span>
              </div>
              <p className="text-base font-bold text-white font-mono mt-1">
                {formatSize(repository.totalSizeBytes)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/70">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono">
                <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
                <span>BRANCH</span>
              </div>
              <p className="text-base font-bold text-white font-mono mt-1 truncate">
                {repository.defaultBranch}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/70">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                <span>STATUS</span>
              </div>
              <p className="text-base font-bold text-emerald-400 font-mono mt-1 capitalize">
                {repository.status}
              </p>
            </div>
          </div>

          {/* Location & Details Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 space-y-3 font-mono text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
              <span className="text-slate-400">Storage Location:</span>
              <div className="flex items-center gap-2">
                <span className="text-slate-200 bg-black/40 px-2.5 py-1 rounded border border-slate-800 text-[11px] truncate max-w-xs">
                  {repository.storagePath}
                </span>
                <button
                  onClick={handleCopyPath}
                  className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Copy path"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
              <span className="text-slate-400">Import Timestamp:</span>
              <span className="text-slate-200">{new Date(repository.importedAt).toLocaleString()}</span>
            </div>

            {repository.githubUrl && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Source Repository:</span>
                <a
                  href={repository.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 underline underline-offset-2"
                >
                  <span>{repository.githubUrl}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {/* Raw JSON toggle */}
          <div className="pt-2">
            <button
              onClick={() => setShowJson(!showJson)}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>{showJson ? 'Hide Metadata JSON' : 'View Full metadata.json'}</span>
              {showJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showJson && (
              <div className="mt-3 p-3.5 rounded-xl bg-black/60 border border-slate-800 font-mono text-[11px] text-slate-300 max-h-48 overflow-auto leading-relaxed">
                <pre>{JSON.stringify(repository, null, 2)}</pre>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end px-6 py-4 border-t border-slate-800 bg-slate-950/40">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

