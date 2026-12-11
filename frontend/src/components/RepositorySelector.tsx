import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  ChevronDown,
  RefreshCw,
  Loader2,
  AlertCircle,
  GitBranch,
  FileArchive,
  Database,
  Plus,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import type { IndexingStatus, Repository } from '../types/repository';

interface RepositorySelectorProps {
  className?: string;
  align?: 'left' | 'right';
  allowAllOption?: boolean;
  allSelected?: boolean;
  onSelectAll?: () => void;
  onSelectRepo?: (repoId: string) => void;
  showIndexButton?: boolean;
  compact?: boolean;
}

const getIndexBadge = (status?: IndexingStatus) => {
  switch (status) {
    case 'indexed':
      return {
        label: 'Indexed',
        dotClass: 'bg-[#B7FF55] shadow-[0_0_6px_#B7FF55]',
        pillClass: 'bg-[#B7FF55]/10 text-[#B7FF55] border-[#B7FF55]/30',
      };
    case 'indexing':
      return {
        label: 'Indexing',
        dotClass: 'bg-[#FF9F1C] animate-pulse',
        pillClass: 'bg-[#FF9F1C]/15 text-[#FF9F1C] border-[#FF9F1C]/30',
      };
    case 'failed':
      return {
        label: 'Failed',
        dotClass: 'bg-[#FF5C5C]',
        pillClass: 'bg-[#FF5C5C]/15 text-[#FF5C5C] border-[#FF5C5C]/30',
      };
    default:
      return {
        label: 'Imported',
        dotClass: 'bg-zinc-400',
        pillClass: 'bg-zinc-800/80 text-zinc-400 border-white/10',
      };
  }
};

export const RepositorySelector: React.FC<RepositorySelectorProps> = ({
  className = '',
  align = 'right',
  allowAllOption = false,
  allSelected = false,
  onSelectAll,
  onSelectRepo,
  showIndexButton = false,
  compact = false,
}) => {
  const navigate = useNavigate();
  const {
    repositories,
    selectedRepoId,
    selectedRepository,
    setSelectedRepoId,
    refreshRepositories,
    triggerRepositoryIndex,
    isLoading,
    error,
  } = useRepository();

  const [isOpen, setIsOpen] = useState(false);
  const [isIndexingId, setIsIndexingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleChooseRepo = (repo: Repository) => {
    setSelectedRepoId(repo.id);
    if (onSelectRepo) {
      onSelectRepo(repo.id);
    }
    setIsOpen(false);
  };

  const handleChooseAll = () => {
    if (onSelectAll) {
      onSelectAll();
    }
    setIsOpen(false);
  };

  const handleQuickIndex = async (e: React.MouseEvent, repoId: string) => {
    e.stopPropagation();
    if (isIndexingId) return;
    setIsIndexingId(repoId);
    try {
      await triggerRepositoryIndex(repoId, false);
    } catch {
      // Context updates indexingError on failure
    } finally {
      setIsIndexingId(null);
    }
  };

  const activeBadge = getIndexBadge(selectedRepository?.indexingStatus);

  return (
    <div ref={containerRef} className={`relative inline-flex items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-2.5 rounded-full bg-[#18181B] border border-white/10 hover:border-[#B7FF55]/40 text-xs font-semibold text-zinc-200 transition-all cursor-pointer ${
          compact ? 'px-3.5 py-1.5' : 'px-4 py-2'
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B7FF55]" />
        ) : (
          <FolderGit2 className="w-4 h-4 text-[#B7FF55] shrink-0" />
        )}

        {allSelected ? (
          <span className="font-mono truncate max-w-[190px] text-white">
            All Repositories ({repositories.length})
          </span>
        ) : selectedRepository ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono truncate max-w-[160px] text-white">
              {selectedRepository.name}
            </span>
            <span className="hidden sm:inline text-[10px] font-mono text-zinc-400 uppercase px-1.5 py-0.5 rounded bg-[#131315] border border-white/5">
              {selectedRepository.importSource}
            </span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${activeBadge.dotClass}`}
              title={`Index Status: ${activeBadge.label}`}
            />
          </div>
        ) : (
          <span className="font-mono text-zinc-400">
            {repositories.length === 0 ? 'No Repositories' : 'Select Repository'}
          </span>
        )}

        <ChevronDown className="w-3.5 h-3.5 text-zinc-400 ml-0.5 shrink-0" />
      </button>

      {showIndexButton &&
        !allSelected &&
        selectedRepository &&
        selectedRepository.indexingStatus !== 'indexed' && (
          <button
            type="button"
            onClick={(e) => handleQuickIndex(e, selectedRepository.id)}
            disabled={isIndexingId === selectedRepository.id || selectedRepository.indexingStatus === 'indexing'}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FF9F1C]/15 hover:bg-[#FF9F1C]/25 border border-[#FF9F1C]/30 text-[#FF9F1C] text-[11px] font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50"
            title="Build ChromaDB vector index for this repository"
          >
            {isIndexingId === selectedRepository.id || selectedRepository.indexingStatus === 'indexing' ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Database className="w-3 h-3" />
            )}
            <span>
              {selectedRepository.indexingStatus === 'indexing' || isIndexingId === selectedRepository.id
                ? 'Indexing...'
                : selectedRepository.indexingStatus === 'failed'
                ? 'Retry Index'
                : 'Index Repo'}
            </span>
          </button>
        )}

      {isOpen && (
        <div
          className={`absolute top-full mt-2 w-80 sm:w-96 rounded-[22px] bg-[#18181B] border border-white/10 shadow-2xl z-50 overflow-hidden ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {/* Header */}
          <div className="px-4 py-2.5 border-b border-white/[0.06] flex items-center justify-between bg-[#131315]">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
              Repository Registry ({repositories.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => refreshRepositories()}
                disabled={isLoading}
                className="p-1 rounded-full text-zinc-400 hover:text-[#B7FF55] hover:bg-white/5 transition-colors cursor-pointer"
                title="Sync repository registry"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#B7FF55]' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate('/repositories');
                }}
                className="flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] hover:bg-[#B7FF55]/25 transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Manage</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="px-4 py-2.5 bg-[#FF5C5C]/10 border-b border-[#FF5C5C]/20 text-[#FF5C5C] text-xs flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{error}</span>
            </div>
          )}

          {/* Options list */}
          <div className="max-h-72 overflow-y-auto py-1.5 divide-y divide-white/[0.03]">
            {allowAllOption && (
              <button
                type="button"
                onClick={handleChooseAll}
                className={`w-full text-left px-4 py-2.5 text-xs flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer ${
                  allSelected ? 'bg-[#B7FF55]/10 text-[#B7FF55] font-semibold' : 'text-zinc-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FolderGit2 className="w-4 h-4 text-[#B7FF55]" />
                  <div>
                    <div className="font-semibold">All Imported Repositories</div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      Aggregated workspace metrics ({repositories.length} repos)
                    </div>
                  </div>
                </div>
              </button>
            )}

            {isLoading && repositories.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-zinc-400 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#B7FF55]" />
                <span>Loading repositories...</span>
              </div>
            ) : repositories.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2.5">
                <FolderGit2 className="w-7 h-7 text-zinc-600 mx-auto" />
                <div className="text-xs text-zinc-400">No repositories connected yet.</div>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/repositories');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#B7FF55] text-black font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Go to Connected Repositories</span>
                </button>
              </div>
            ) : (
              repositories.map((repo) => {
                const isSelected = !allSelected && repo.id === selectedRepoId;
                const badge = getIndexBadge(repo.indexingStatus);
                return (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => handleChooseRepo(repo)}
                    className={`w-full text-left px-4 py-2.5 text-xs flex items-center justify-between gap-2 hover:bg-white/5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#B7FF55]/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {repo.importSource === 'github' ? (
                        <GitBranch
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? 'text-[#B7FF55]' : 'text-zinc-400'
                          }`}
                        />
                      ) : (
                        <FileArchive
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? 'text-[#B7FF55]' : 'text-[#FF9F1C]'
                          }`}
                        />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`font-mono font-semibold truncate ${
                            isSelected ? 'text-[#B7FF55]' : 'text-zinc-100'
                          }`}
                        >
                          {repo.name}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 truncate">
                          @{repo.owner} • {repo.importSource.toUpperCase()} • {repo.fileCount || 0} files
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${badge.pillClass}`}
                    >
                      {badge.label}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
