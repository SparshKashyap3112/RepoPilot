import React, { useState, useCallback } from 'react';
import {
  FolderGit2,
  Plus,
  Search,
  RefreshCw,
  FileCode,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import type { Repository } from '../types/repository';
import { RepositoryCard } from '../components/RepositoryCard';
import { ImportRepositoryModal } from '../components/ImportRepositoryModal';
import { RepositoryDetailsModal } from '../components/RepositoryDetailsModal';

interface Notification {
  type: 'success' | 'error';
  message: string;
}

export const RepositoriesPage: React.FC = () => {
  const {
    repositories,
    isLoading,
    error: registryError,
    refreshRepositories,
    registerImportedRepository,
    removeRepository,
    triggerRepositoryIndex,
  } = useRepository();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterSource, setFilterSource] = useState<'all' | 'github' | 'zip'>('all');

  // Modal states
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedRepoForDetails, setSelectedRepoForDetails] = useState<Repository | null>(null);

  // Notification toast
  const [notification, setNotification] = useState<Notification | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const fetchRepositories = useCallback(async () => {
    const list = await refreshRepositories();
    if (registryError && list.length === 0) {
      showNotification('error', registryError);
    }
  }, [refreshRepositories, registryError]);

  const handleImportSuccess = (newRepo: Repository) => {
    registerImportedRepository(newRepo, true);
    showNotification('success', `Repository "${newRepo.name}" imported and synced across RepoPilot!`);
  };

  const handleDeleteRepository = async (id: string) => {
    try {
      await removeRepository(id);
      if (selectedRepoForDetails?.id === id) {
        setSelectedRepoForDetails(null);
      }
      showNotification('success', 'Repository and storage files deleted across all modules.');
    } catch (err) {
      showNotification(
        'error',
        err instanceof Error ? err.message : 'Failed to delete repository'
      );
    }
  };

  const handleIndexRepository = async (id: string) => {
    try {
      await triggerRepositoryIndex(id, true);
      showNotification('success', 'Repository vector index updated successfully.');
    } catch (err) {
      showNotification(
        'error',
        err instanceof Error ? err.message : 'Failed to index repository'
      );
    }
  };

  const filteredRepositories = repositories.filter((repo) => {
    const matchesSource =
      filterSource === 'all' || repo.importSource === filterSource;

    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      query === '' ||
      repo.name.toLowerCase().includes(query) ||
      repo.owner.toLowerCase().includes(query) ||
      (repo.description && repo.description.toLowerCase().includes(query));

    return matchesSource && matchesSearch;
  });

  const totalFiles = repositories.reduce((sum, r) => sum + (r.fileCount || 0), 0);
  const totalSizeBytes = repositories.reduce((sum, r) => sum + (r.totalSizeBytes || 0), 0);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-7 pb-12">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl flex items-center gap-3 border shadow-2xl backdrop-blur-md transition-all ${
            notification.type === 'success'
              ? 'bg-[#18181B] border-[#B7FF55]/40 text-[#B7FF55]'
              : 'bg-[#18181B] border-[#FF5C5C]/40 text-[#FF5C5C]'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span className="text-xs font-mono font-medium">{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="p-1 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white font-heading tracking-wider uppercase">
            CONNECTED REPOSITORIES
          </h1>
          <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
            Manage local codebase ingestion, ChromaDB vector stores, and AST symbol indexes.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchRepositories}
            disabled={isLoading}
            className="p-2.5 rounded-full bg-[#18181B] border border-white/5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            title="Refresh Repositories"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#B7FF55]' : ''}`} />
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] text-black font-heading font-bold text-xs shadow-[0_0_20px_rgba(183,255,85,0.3)] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Import Repository</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-[22px] bg-[#18181B] border border-white/[0.06] flex items-center justify-between">
          <div>
            <div className="text-[11px] font-heading font-black tracking-widest text-zinc-400 uppercase">
              REPOSITORIES
            </div>
            <div className="text-2xl font-black text-white font-heading mt-1">
              {repositories.length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#131315] border border-white/5 flex items-center justify-center text-[#B7FF55]">
            <FolderGit2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-[22px] bg-[#18181B] border border-white/[0.06] flex items-center justify-between">
          <div>
            <div className="text-[11px] font-heading font-black tracking-widest text-zinc-400 uppercase">
              INDEXED FILES
            </div>
            <div className="text-2xl font-black text-white font-heading mt-1">
              {totalFiles}
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#131315] border border-white/5 flex items-center justify-center text-[#FF9F1C]">
            <FileCode className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-[22px] bg-[#18181B] border border-white/[0.06] flex items-center justify-between">
          <div>
            <div className="text-[11px] font-heading font-black tracking-widest text-zinc-400 uppercase">
              LOCAL STORAGE
            </div>
            <div className="text-2xl font-black text-white font-heading mt-1">
              {formatSize(totalSizeBytes)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#131315] border border-white/5 flex items-center justify-center text-zinc-300">
            <HardDrive className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#18181B] border border-white/[0.06] rounded-full py-2 pl-10 pr-4 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#B7FF55] transition-colors font-mono"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {(['all', 'github', 'zip'] as const).map((source) => (
            <button
              key={source}
              onClick={() => setFilterSource(source)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                filterSource === source
                  ? 'bg-[#B7FF55] text-black font-bold'
                  : 'bg-[#18181B] text-zinc-400 hover:text-white border border-white/5'
              }`}
            >
              {source}
            </button>
          ))}
        </div>
      </div>

      {/* Repositories Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-[24px] bg-[#18181B] border border-white/5 animate-pulse"
            />
          ))}
        </div>
      ) : filteredRepositories.length === 0 ? (
        <div className="rounded-[26px] bg-[#18181B] border border-dashed border-white/10 p-16 text-center space-y-4">
          <FolderGit2 className="w-12 h-12 text-zinc-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white font-heading">
              {searchQuery ? 'No matching repositories' : 'No repositories connected yet'}
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              {searchQuery
                ? 'Try adjusting your search query or filters.'
                : 'Import a public GitHub repository or upload a ZIP archive to unlock AI code review and RAG intelligence.'}
            </p>
          </div>
          {!searchQuery && (
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF55] text-black font-heading font-bold text-xs shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Import First Repository</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRepositories.map((repo) => (
            <RepositoryCard
              key={repo.id}
              repository={repo}
              onViewDetails={(r) => setSelectedRepoForDetails(r)}
              onDelete={handleDeleteRepository}
              onIndex={handleIndexRepository}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      <ImportRepositoryModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={handleImportSuccess}
      />

      <RepositoryDetailsModal
        repository={selectedRepoForDetails}
        onClose={() => setSelectedRepoForDetails(null)}
      />
    </div>
  );
};
