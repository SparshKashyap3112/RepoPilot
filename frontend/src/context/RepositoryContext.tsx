import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { repositoryService } from '../services/repositoryService';
import { chatService } from '../services/chatService';
import type { IndexingStatus, Repository } from '../types/repository';

export interface RefreshOptions {
  selectRepoId?: string | null;
  silent?: boolean;
}

interface RepositoryContextType {
  repositories: Repository[];
  selectedRepoId: string | null;
  selectedRepository: Repository | null;
  setSelectedRepoId: (id: string | null) => void;
  refreshRepositories: (options?: RefreshOptions) => Promise<Repository[]>;
  registerImportedRepository: (repo: Repository, autoSelect?: boolean) => void;
  removeRepository: (id: string) => Promise<void>;
  triggerRepositoryIndex: (id: string, force?: boolean) => Promise<void>;
  updateRepositoryFields: (id: string, patch: Partial<Repository>) => void;
  isLoading: boolean;
  error: string | null;
}

const RepositoryContext = createContext<RepositoryContextType | undefined>(undefined);

const LOCAL_STORAGE_SELECTED_KEY = 'repopilot_selected_repo_id';
const LOCAL_STORAGE_SYNC_KEY = 'repopilot_registry_sync_ts';

export const RepositoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoIdState] = useState<string | null>(() => {
    return localStorage.getItem(LOCAL_STORAGE_SELECTED_KEY) || null;
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastSyncRef = useRef<number>(0);

  const persistSelectedId = useCallback((id: string | null) => {
    if (id) {
      localStorage.setItem(LOCAL_STORAGE_SELECTED_KEY, id);
    } else {
      localStorage.removeItem(LOCAL_STORAGE_SELECTED_KEY);
    }
  }, []);

  const broadcastRegistryChange = useCallback(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_SYNC_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const refreshRepositories = useCallback(
    async (options?: RefreshOptions): Promise<Repository[]> => {
      try {
        if (!options?.silent) {
          setIsLoading(true);
        }
        setError(null);
        const data = await repositoryService.getRepositories();
        lastSyncRef.current = Date.now();
        setRepositories(data);

        // Preserve valid selection, honor explicit override, or fall back to newest repo
        setSelectedRepoIdState((currentId) => {
          const requestedId = options?.selectRepoId;
          if (requestedId && data.some((r) => r.id === requestedId)) {
            persistSelectedId(requestedId);
            return requestedId;
          }
          if (currentId && data.some((r) => r.id === currentId)) {
            return currentId;
          }
          if (data.length > 0) {
            persistSelectedId(data[0].id);
            return data[0].id;
          }
          persistSelectedId(null);
          return null;
        });

        return data;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to load repositories from registry.';
        console.error('Failed to load repositories in context:', err);
        setError(message);
        return [];
      } finally {
        if (!options?.silent) {
          setIsLoading(false);
        }
      }
    },
    [persistSelectedId]
  );

  // Initial load
  useEffect(() => {
    refreshRepositories();
  }, [refreshRepositories]);

  // Cross-tab synchronization & focus refresh (throttled)
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_STORAGE_SELECTED_KEY) {
        setSelectedRepoIdState(event.newValue || null);
      } else if (event.key === LOCAL_STORAGE_SYNC_KEY) {
        refreshRepositories({ silent: true });
      }
    };

    const handleFocus = () => {
      const now = Date.now();
      if (now - lastSyncRef.current > 5000) {
        refreshRepositories({ silent: true });
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshRepositories]);

  const setSelectedRepoId = useCallback(
    (id: string | null) => {
      setSelectedRepoIdState(id);
      persistSelectedId(id);
    },
    [persistSelectedId]
  );

  const updateRepositoryFields = useCallback((id: string, patch: Partial<Repository>) => {
    setRepositories((prev) =>
      prev.map((repo) => (repo.id === id ? { ...repo, ...patch, id: repo.id } : repo))
    );
  }, []);

  const registerImportedRepository = useCallback(
    (repo: Repository, autoSelect: boolean = true) => {
      setRepositories((prev) => {
        const filtered = prev.filter((r) => r.id !== repo.id);
        return [repo, ...filtered];
      });
      if (autoSelect) {
        setSelectedRepoIdState(repo.id);
        persistSelectedId(repo.id);
      }
      broadcastRegistryChange();
      // Reconcile silently with authoritative backend registry
      refreshRepositories({ selectRepoId: autoSelect ? repo.id : undefined, silent: true });
    },
    [broadcastRegistryChange, persistSelectedId, refreshRepositories]
  );

  const removeRepository = useCallback(
    async (id: string) => {
      await repositoryService.deleteRepository(id);

      setRepositories((prev) => {
        const remaining = prev.filter((r) => r.id !== id);
        setSelectedRepoIdState((currentId) => {
          if (currentId === id) {
            const nextId = remaining.length > 0 ? remaining[0].id : null;
            persistSelectedId(nextId);
            return nextId;
          }
          return currentId;
        });
        return remaining;
      });

      broadcastRegistryChange();
      await refreshRepositories({ silent: true });
    },
    [broadcastRegistryChange, persistSelectedId, refreshRepositories]
  );

  const triggerRepositoryIndex = useCallback(
    async (id: string, force: boolean = false) => {
      updateRepositoryFields(id, { indexingStatus: 'indexing', indexingError: null });
      try {
        const res = await chatService.indexRepository(id, force);
        const status: IndexingStatus = res.indexingStatus || 'indexed';
        updateRepositoryFields(id, {
          indexingStatus: status,
          indexedFileCount: res.fileCount ?? 0,
          indexedChunkCount: res.chunkCount ?? 0,
          lastIndexedAt: new Date().toISOString(),
          indexingError: null,
        });
        broadcastRegistryChange();
        await refreshRepositories({ silent: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Indexing failed';
        updateRepositoryFields(id, {
          indexingStatus: 'failed',
          indexingError: msg,
        });
        throw err;
      }
    },
    [broadcastRegistryChange, refreshRepositories, updateRepositoryFields]
  );

  const selectedRepository =
    repositories.find((r) => r.id === selectedRepoId) || null;

  return (
    <RepositoryContext.Provider
      value={{
        repositories,
        selectedRepoId,
        selectedRepository,
        setSelectedRepoId,
        refreshRepositories,
        registerImportedRepository,
        removeRepository,
        triggerRepositoryIndex,
        updateRepositoryFields,
        isLoading,
        error,
      }}
    >
      {children}
    </RepositoryContext.Provider>
  );
};

export const useRepository = (): RepositoryContextType => {
  const context = useContext(RepositoryContext);
  if (!context) {
    throw new Error('useRepository must be used within a RepositoryProvider');
  }
  return context;
};
