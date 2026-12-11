import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  GitBranch,
  HardDrive,
  FileCode,
  Calendar,
  Trash2,
  Info,
  Loader2,
  FileArchive,
  Sparkles,
  ShieldCheck,
  Database,
  RefreshCw,
} from 'lucide-react';
import type { Repository } from '../types/repository';
import { useRepository } from '../context/RepositoryContext';

interface RepositoryCardProps {
  repository: Repository;
  onViewDetails: (repo: Repository) => void;
  onDelete: (id: string) => Promise<void>;
  onIndex?: (id: string) => Promise<void>;
}

export const RepositoryCard: React.FC<RepositoryCardProps> = ({
  repository,
  onViewDetails,
  onDelete,
  onIndex,
}) => {
  const navigate = useNavigate();
  const { selectedRepoId, setSelectedRepoId } = useRepository();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isSelected = selectedRepoId === repository.id;
  const indexingStatus = repository.indexingStatus || 'not_indexed';

  const handleIndex = async () => {
    if (!onIndex || isIndexing) return;
    setIsIndexing(true);
    try {
      await onIndex(repository.id);
    } finally {
      setIsIndexing(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  const handleSelectAndNavigate = (route: string) => {
    setSelectedRepoId(repository.id);
    navigate(route);
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsDeleting(true);
    try {
      await onDelete(repository.id);
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      className={`rounded-[24px] bg-[#18181B] border transition-all duration-200 p-6 flex flex-col justify-between group relative overflow-hidden ${
        isSelected
          ? 'border-[#B7FF55]/60 shadow-[0_0_24px_rgba(183,255,85,0.08)]'
          : 'border-white/[0.06] hover:border-white/10'
      }`}
    >
      <div className="space-y-4">
        {/* Card Header: Source Badge & Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                isSelected
                  ? 'bg-[#B7FF55] text-black border-[#B7FF55]'
                  : 'bg-[#1F1F23] text-zinc-300 border-white/5'
              }`}
            >
              {repository.importSource === 'github' ? (
                <FolderGit2 className="w-5 h-5" />
              ) : (
                <FileArchive className="w-5 h-5 text-[#FF9F1C]" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white font-heading tracking-tight truncate group-hover:text-[#B7FF55] transition-colors">
                {repository.name}
              </h3>
              <p className="text-xs font-mono text-zinc-400 truncate">
                @{repository.owner}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSelected && (
              <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] border border-[#B7FF55]/30">
                ACTIVE
              </span>
            )}
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border uppercase ${
                indexingStatus === 'indexed'
                  ? 'bg-[#B7FF55]/10 text-[#B7FF55] border-[#B7FF55]/25'
                  : indexingStatus === 'indexing' || isIndexing
                  ? 'bg-[#FF9F1C]/15 text-[#FF9F1C] border-[#FF9F1C]/30'
                  : indexingStatus === 'failed'
                  ? 'bg-[#FF5C5C]/15 text-[#FF5C5C] border-[#FF5C5C]/30'
                  : 'bg-[#1F1F23] text-zinc-400 border-white/5'
              }`}
              title={repository.indexingError || `Index status: ${indexingStatus}`}
            >
              {isIndexing || indexingStatus === 'indexing'
                ? 'INDEXING'
                : indexingStatus === 'indexed'
                ? 'INDEXED'
                : indexingStatus === 'failed'
                ? 'INDEX FAILED'
                : 'IMPORTED'}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1F1F23] text-zinc-300 border border-white/5 uppercase">
              {repository.importSource}
            </span>
          </div>
        </div>

        {/* Description */}
        <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed min-h-[36px]">
          {repository.description || 'No description provided for this indexed repository.'}
        </p>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-2.5 text-xs font-mono pt-1">
          <div className="p-2.5 rounded-xl bg-[#131315] border border-white/[0.03] flex items-center gap-2 text-zinc-300">
            <GitBranch className="w-3.5 h-3.5 text-[#B7FF55]" />
            <span className="truncate">{repository.defaultBranch || 'main'}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#131315] border border-white/[0.03] flex items-center gap-2 text-zinc-300">
            <FileCode className="w-3.5 h-3.5 text-[#FF9F1C]" />
            <span>{repository.fileCount || 0} Files</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#131315] border border-white/[0.03] flex items-center gap-2 text-zinc-300">
            <HardDrive className="w-3.5 h-3.5 text-zinc-400" />
            <span>{formatSize(repository.totalSizeBytes || 0)}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#131315] border border-white/[0.03] flex items-center gap-2 text-zinc-300">
            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
            <span className="truncate">
              {repository.importedAt ? new Date(repository.importedAt).toLocaleDateString() : 'Recent'}
            </span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="pt-5 mt-4 border-t border-white/[0.04] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSelectAndNavigate('/review')}
            className="px-3 py-1.5 rounded-full bg-[#1F1F23] hover:bg-[#B7FF55] hover:text-black text-zinc-300 text-xs font-semibold border border-white/5 transition-all flex items-center gap-1.5 cursor-pointer"
            title="Review Code"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Review</span>
          </button>

          <button
            onClick={() => handleSelectAndNavigate('/intel')}
            className="px-3 py-1.5 rounded-full bg-[#1F1F23] hover:bg-[#B7FF55] hover:text-black text-zinc-300 text-xs font-semibold border border-white/5 transition-all flex items-center gap-1.5 cursor-pointer"
            title="Ask Questions with RAG"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Intel</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {onIndex && (
            <button
              onClick={handleIndex}
              disabled={isIndexing || indexingStatus === 'indexing'}
              className="p-2 rounded-full text-zinc-400 hover:text-[#B7FF55] hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-40"
              title={indexingStatus === 'indexed' ? 'Re-index repository' : 'Index repository for RAG'}
            >
              {isIndexing || indexingStatus === 'indexing' ? (
                <RefreshCw className="w-4 h-4 animate-spin text-[#FF9F1C]" />
              ) : (
                <Database className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            onClick={() => onViewDetails(repository)}
            className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="View Details"
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              confirmDelete
                ? 'bg-[#FF5C5C]/20 text-[#FF5C5C]'
                : 'text-zinc-500 hover:text-[#FF5C5C] hover:bg-white/5'
            }`}
            title={confirmDelete ? 'Click again to confirm delete' : 'Delete repository'}
          >
            {isDeleting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
