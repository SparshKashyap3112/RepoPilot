import React, { useState, useRef } from 'react';
import {
  X,
  GitBranch,
  UploadCloud,
  FileArchive,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FolderPlus,
} from 'lucide-react';
import { repositoryService } from '../services/repositoryService';
import type { Repository } from '../types/repository';

interface ImportRepositoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (repo: Repository) => void;
}

type TabType = 'github' | 'zip';

export const ImportRepositoryModal: React.FC<ImportRepositoryModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('github');

  // GitHub form state
  const [githubUrl, setGithubUrl] = useState('');

  // ZIP form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customName, setCustomName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Status and loading state
  const [isLoading, setIsLoading] = useState(false);
  const [progressStep, setProgressStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setGithubUrl('');
    setSelectedFile(null);
    setCustomName('');
    setError(null);
    setIsLoading(false);
    setProgressStep('');
  };

  const handleClose = () => {
    if (!isLoading) {
      resetForm();
      onClose();
    }
  };

  const handleFileSelect = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setError('Please select a valid .zip archive file.');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setError(`File size (${(file.size / 1024 / 1024).toFixed(1)} MB) exceeds maximum limit of 100 MB.`);
      return;
    }

    setError(null);
    setSelectedFile(file);
    if (!customName) {
      setCustomName(file.name.replace(/\.zip$/i, ''));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (activeTab === 'github') {
        if (!githubUrl.trim()) {
          throw new Error('Please enter a GitHub repository URL.');
        }

        setProgressStep('Validating GitHub repository metadata...');
        const timer1 = setTimeout(() => {
          setProgressStep('Downloading repository archive from GitHub...');
        }, 1200);
        const timer2 = setTimeout(() => {
          setProgressStep('Extracting source files and building local index...');
        }, 3000);

        try {
          const repo = await repositoryService.importFromGitHub(githubUrl.trim());
          clearTimeout(timer1);
          clearTimeout(timer2);
          setProgressStep('Import complete!');
          setTimeout(() => {
            onSuccess(repo);
            handleClose();
          }, 400);
        } catch (err) {
          clearTimeout(timer1);
          clearTimeout(timer2);
          throw err;
        }
      } else {
        if (!selectedFile) {
          throw new Error('Please select a ZIP file to upload.');
        }

        setProgressStep(`Uploading ${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(1)} MB)...`);
        const timer1 = setTimeout(() => {
          setProgressStep('Validating archive safety & extracting files...');
        }, 1200);

        try {
          const repo = await repositoryService.importFromZip(selectedFile, customName);
          clearTimeout(timer1);
          setProgressStep('Import complete!');
          setTimeout(() => {
            onSuccess(repo);
            handleClose();
          }, 400);
        } catch (err) {
          clearTimeout(timer1);
          throw err;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Repository import failed.');
      setIsLoading(false);
      setProgressStep('');
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity"
        onClick={handleClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl rounded-[28px] border border-white/10 bg-[#18181B] text-white shadow-2xl overflow-hidden z-10">
        {/* Glow Accent */}
        <div className="absolute top-0 right-1/4 w-72 h-36 bg-[#B7FF55]/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">Add Repository</h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Import codebase into RepoPilot local workspace
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs Switcher */}
        <div className="px-6 pt-5">
          <div className="flex p-1 rounded-xl bg-slate-900/80 border border-slate-800">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                setActiveTab('github');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'github'
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-900/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <GitBranch className="w-4 h-4" />
              <span>Import from GitHub</span>
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                setActiveTab('zip');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'zip'
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-900/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>Upload ZIP Archive</span>
            </button>
          </div>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{error}</div>
            </div>
          )}

          {activeTab === 'github' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono font-medium text-slate-300 mb-1.5">
                  GitHub Repository URL
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    disabled={isLoading}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 font-sans">
                  RepoPilot will validate repository availability, download source archive, and safely unpack it.
                </p>
              </div>

              {/* Sample Suggestions */}
              <div>
                <span className="text-[11px] font-mono text-slate-400">Quick suggestions:</span>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {[
                    'https://github.com/octocat/Hello-World',
                    'https://github.com/expressjs/express',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      disabled={isLoading}
                      onClick={() => setGithubUrl(sample)}
                      className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-800/60 hover:bg-slate-800 text-indigo-300 border border-slate-700/60 transition-colors cursor-pointer"
                    >
                      {sample.replace('https://github.com/', '')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Dropzone */}
              <div>
                <label className="block text-xs font-mono font-medium text-slate-300 mb-1.5">
                  ZIP Archive File (Max 100 MB)
                </label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : selectedFile
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : 'border-slate-700 hover:border-indigo-500/60 bg-slate-900/40 hover:bg-slate-900/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".zip,application/zip"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelect(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                    disabled={isLoading}
                  />

                  {selectedFile ? (
                    <div className="flex items-center justify-center gap-3">
                      <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                        <FileArchive className="w-6 h-6" />
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-semibold text-white truncate max-w-xs font-mono">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-slate-400 font-mono">
                          {formatFileSize(selectedFile.size)} • ZIP Archive
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="h-10 w-10 rounded-full bg-indigo-500/10 text-indigo-400 mx-auto flex items-center justify-center border border-indigo-500/20">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-300">
                          Drag and drop your repository ZIP here, or{' '}
                          <span className="text-indigo-400 font-semibold underline underline-offset-2">
                            Browse Files
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono mt-1">
                          ZIP format only • Safe extraction with path traversal guards
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Custom Repo Name */}
              {selectedFile && (
                <div>
                  <label className="block text-xs font-mono font-medium text-slate-300 mb-1.5">
                    Repository Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="custom-repository-name"
                    disabled={isLoading}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono"
                  />
                </div>
              )}
            </div>
          )}

          {/* Progress Indicator */}
          {isLoading && (
            <div className="p-4 rounded-xl bg-indigo-950/40 border border-indigo-500/30 space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs font-mono text-indigo-300">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                <span className="font-semibold">{progressStep || 'Processing import...'}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full animate-pulse w-3/4" />
              </div>
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.06]">
            <button
              type="button"
              disabled={isLoading}
              onClick={handleClose}
              className="px-5 py-2.5 rounded-full text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || (activeTab === 'github' ? !githubUrl.trim() : !selectedFile)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] text-black text-xs font-heading font-bold shadow-[0_0_15px_rgba(183,255,85,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>Importing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-black" />
                  <span>Import Repository</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
