import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Send,
  RefreshCw,
  Trash2,
  AlertCircle,
  FolderGit2,
  Loader2,
  ArrowRight,
  Database,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { RepositorySelector } from '../components/RepositorySelector';
import { ChatMessageItem, ThinkingIndicator } from '../components/chat/ChatMessageItem';
import { chatService } from '../services/chatService';
import type { ChatMessage, IndexStatus } from '../types/chat';

export const IntelPage: React.FC = () => {
  const {
    repositories,
    selectedRepoId,
    selectedRepository,
    updateRepositoryFields,
    refreshRepositories,
    isLoading: isReposLoading,
  } = useRepository();

  // Chat conversation state per repository stored in memory
  const [conversations, setConversations] = useState<Record<string, ChatMessage[]>>({});
  const [inputQuestion, setInputQuestion] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Indexing status state
  const [indexingStatus, setIndexingStatus] = useState<IndexStatus>('not_indexed');
  const [indexedFilesCount, setIndexedFilesCount] = useState<number>(0);
  const [indexedChunksCount, setIndexedChunksCount] = useState<number>(0);
  const [isIndexingLoading, setIsIndexingLoading] = useState(false);

  // UI state
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const currentMessages = selectedRepoId ? conversations[selectedRepoId] || [] : [];

  // Scroll to bottom when messages update
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [currentMessages, isGenerating, scrollToBottom]);

  // Fetch indexing status whenever selected repository changes
  const checkStatus = useCallback(async (repoId: string) => {
    try {
      const res = await chatService.getIndexStatus(repoId);
      setIndexingStatus(res.indexingStatus);
      setIndexedFilesCount(res.fileCount || 0);
      setIndexedChunksCount(res.chunkCount || 0);
      updateRepositoryFields(repoId, {
        indexingStatus: res.indexingStatus,
        indexedFileCount: res.fileCount || 0,
        indexedChunkCount: res.chunkCount || 0,
      });
    } catch {
      setIndexingStatus('not_indexed');
    }
  }, [updateRepositoryFields]);

  useEffect(() => {
    setErrorMessage(null);
    setConfirmClearChat(false);
    if (selectedRepoId) {
      setIndexingStatus(selectedRepository?.indexingStatus || 'not_indexed');
      setIndexedFilesCount(selectedRepository?.indexedFileCount || 0);
      setIndexedChunksCount(selectedRepository?.indexedChunkCount || 0);
      checkStatus(selectedRepoId);
    } else {
      setIndexingStatus('not_indexed');
      setIndexedFilesCount(0);
      setIndexedChunksCount(0);
    }
  }, [selectedRepoId, checkStatus]);

  // Manual Trigger Re-index
  const handleTriggerIndex = async (force: boolean = false) => {
    if (!selectedRepoId) return;

    setIsIndexingLoading(true);
    setIndexingStatus('indexing');
    setErrorMessage(null);
    updateRepositoryFields(selectedRepoId, { indexingStatus: 'indexing', indexingError: null });

    try {
      const res = await chatService.indexRepository(selectedRepoId, force);
      setIndexingStatus(res.indexingStatus);
      setIndexedFilesCount(res.fileCount || 0);
      setIndexedChunksCount(res.chunkCount || 0);
      updateRepositoryFields(selectedRepoId, {
        indexingStatus: res.indexingStatus,
        indexedFileCount: res.fileCount || 0,
        indexedChunkCount: res.chunkCount || 0,
        lastIndexedAt: new Date().toISOString(),
        indexingError: null,
      });
      await refreshRepositories({ silent: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Indexing failed. Please check backend/AI service logs.';
      setIndexingStatus('failed');
      setErrorMessage(msg);
      updateRepositoryFields(selectedRepoId, { indexingStatus: 'failed', indexingError: msg });
    } finally {
      setIsIndexingLoading(false);
    }
  };

  // Send Chat Message
  const handleSendMessage = async (textToSend?: string) => {
    const question = (textToSend || inputQuestion).trim();
    if (!question || !selectedRepoId || isGenerating) return;

    setInputQuestion('');
    setErrorMessage(null);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    // Append user message immediately
    setConversations((prev) => ({
      ...prev,
      [selectedRepoId]: [...(prev[selectedRepoId] || []), userMessage],
    }));

    setIsGenerating(true);

    try {
      const response = await chatService.sendChatMessage(selectedRepoId, question);

      const aiMessage: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: response.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: response.sources || [],
        promptQuestion: question,
      };

      setConversations((prev) => ({
        ...prev,
        [selectedRepoId]: [...(prev[selectedRepoId] || []), aiMessage],
      }));

      // Update index status to indexed if not already and sync global context
      if (indexingStatus !== 'indexed') {
        setIndexingStatus('indexed');
        await checkStatus(selectedRepoId);
        await refreshRepositories({ silent: true });
      }
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : 'Failed to get answer from AI service.';
      setErrorMessage(errorMsg);

      const errorAiMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'ai',
        text: `**Error generating answer:** ${errorMsg}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
        promptQuestion: question,
      };

      setConversations((prev) => ({
        ...prev,
        [selectedRepoId]: [...(prev[selectedRepoId] || []), errorAiMessage],
      }));
    } finally {
      setIsGenerating(false);
    }
  };

  // Clear Chat History for Current Repository
  const handleClearHistory = async () => {
    if (!selectedRepoId) return;

    try {
      await chatService.clearConversation(selectedRepoId);
      setConversations((prev) => ({
        ...prev,
        [selectedRepoId]: [],
      }));
      setConfirmClearChat(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to clear conversation history.'
      );
    }
  };

  const starterQuestions = [
    'Explain the overall project architecture.',
    'Summarize key modules, files, and responsibilities in a table.',
    'How does the API or routing flow work?',
    'Where is core business logic implemented?',
    'List important dependencies and external integrations.',
  ];

  if (isReposLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#B7FF55]" />
        <p className="text-xs font-mono text-zinc-400">Loading codebase workspaces...</p>
      </div>
    );
  }

  if (repositories.length === 0) {
    return (
      <div className="rounded-[26px] border border-dashed border-white/10 bg-[#18181B] p-12 text-center space-y-4 max-w-xl mx-auto my-12">
        <div className="h-12 w-12 rounded-2xl bg-[#B7FF55]/15 border border-[#B7FF55]/30 text-[#B7FF55] mx-auto flex items-center justify-center">
          <FolderGit2 className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold font-heading text-white tracking-tight">No Repositories Imported</h2>
          <p className="text-xs text-zinc-400 leading-relaxed font-sans">
            Please import a GitHub repository or upload a ZIP archive first to explore code intelligence.
          </p>
        </div>
        <Link
          to="/repositories"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] text-black text-xs font-heading font-bold transition-colors shadow-[0_0_18px_rgba(183,255,85,0.25)]"
        >
          <span>Go to Repository Manager</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-8.5rem)] flex flex-col space-y-4">
      {/* Top Intelligence Header Bar */}
      <div className="rounded-[22px] border border-white/[0.06] bg-[#18181B] p-4 flex flex-wrap items-center justify-between gap-4">
        {/* Repository Switcher */}
        <RepositorySelector align="left" />

        {/* Index Status & Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Index Status Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-mono border border-white/5 bg-[#131315]">
            {indexingStatus === 'indexed' ? (
              <span className="flex items-center gap-1.5 text-[#B7FF55] font-semibold">
                <span className="h-2 w-2 rounded-full bg-[#B7FF55] shadow-[0_0_8px_#B7FF55]" />
                <span>Indexed ({indexedFilesCount} files • {indexedChunksCount} chunks)</span>
              </span>
            ) : indexingStatus === 'indexing' ? (
              <span className="flex items-center gap-1.5 text-[#FF9F1C]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF9F1C]" />
                <span>Indexing in progress...</span>
              </span>
            ) : indexingStatus === 'failed' ? (
              <span className="flex items-center gap-1.5 text-[#FF5C5C]">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Indexing Failed</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-zinc-400">
                <Database className="w-3.5 h-3.5 text-[#FF9F1C]" />
                <span>Not Indexed</span>
              </span>
            )}
          </div>

          {/* Re-index Button */}
          <button
            onClick={() => handleTriggerIndex(true)}
            disabled={isIndexingLoading || indexingStatus === 'indexing'}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-heading font-semibold text-zinc-300 hover:text-white bg-[#131315] border border-white/5 hover:border-white/10 transition-colors disabled:opacity-50 cursor-pointer"
            title="Re-index repository source"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isIndexingLoading ? 'animate-spin text-[#B7FF55]' : ''}`} />
            <span>Re-Index</span>
          </button>

          {/* Clear Chat Button */}
          {confirmClearChat ? (
            <div className="flex items-center gap-1">
              <button
                onClick={handleClearHistory}
                className="px-2.5 py-1 rounded-lg text-xs font-mono bg-rose-600 hover:bg-rose-500 text-white font-semibold transition-colors cursor-pointer"
              >
                Confirm Clear
              </button>
              <button
                onClick={() => setConfirmClearChat(false)}
                className="px-2 py-1 rounded-lg text-xs font-mono bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmClearChat(true)}
              disabled={currentMessages.length === 0}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors disabled:opacity-40 cursor-pointer"
              title="Clear conversation history"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Chat Thread Container */}
      <div className="flex-1 rounded-[26px] border border-white/[0.06] bg-[#0B0B0E] p-4 sm:p-6 overflow-y-auto flex flex-col">
        {errorMessage && (
          <div className="max-w-5xl w-full mx-auto mb-4 p-3.5 rounded-2xl bg-[#FF5C5C]/10 border border-[#FF5C5C]/25 text-[#FF5C5C] text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-zinc-400 hover:text-white text-xs font-mono cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Empty Conversation State */}
        {currentMessages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-5 my-auto">
            <div className="h-14 w-14 rounded-2xl bg-[#B7FF55]/15 border border-[#B7FF55]/30 flex items-center justify-center text-[#B7FF55] shadow-[0_0_24px_rgba(183,255,85,0.15)]">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="max-w-lg space-y-1.5">
              <h3 className="text-lg font-bold font-heading text-white tracking-tight">
                Ask RepoPilot about {selectedRepository?.name}
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                Powered by semantic and keyword hybrid retrieval with GitHub-Flavored Markdown tables, syntax-highlighted code blocks, and collapsible source evidence.
              </p>
            </div>

            {/* Quick Starter Chips */}
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl pt-2">
              {starterQuestions.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleSendMessage(prompt)}
                  disabled={isGenerating}
                  className="text-xs font-mono px-3.5 py-2 rounded-xl bg-[#18181B] hover:bg-[#222227] text-zinc-300 hover:text-[#B7FF55] border border-white/[0.06] hover:border-[#B7FF55]/30 transition-all text-left cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-5xl w-full mx-auto space-y-6 pb-2">
            {currentMessages.map((msg) => (
              <ChatMessageItem
                key={msg.id}
                message={msg}
                onRegenerate={(q) => handleSendMessage(q)}
                isGenerating={isGenerating}
              />
            ))}

            {isGenerating && <ThinkingIndicator />}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Box Bar */}
      <div className="rounded-[24px] border border-white/[0.06] bg-[#18181B] p-3 flex items-end gap-3 shadow-xl">
        <textarea
          ref={textareaRef}
          value={inputQuestion}
          onChange={(e) => setInputQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendMessage();
            }
          }}
          disabled={isGenerating || !selectedRepoId}
          placeholder={
            selectedRepository
              ? `Ask anything about ${selectedRepository.name} (Enter to send, Shift+Enter for newline)...`
              : 'Select a repository above to start...'
          }
          rows={2}
          className="flex-1 bg-transparent border-0 px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none resize-none font-sans leading-relaxed"
        />

        <button
          onClick={() => handleSendMessage()}
          disabled={!inputQuestion.trim() || isGenerating || !selectedRepoId}
          className="w-10 h-10 rounded-full bg-[#B7FF55] hover:bg-[#A8F044] text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_12px_rgba(183,255,85,0.3)] flex items-center justify-center cursor-pointer shrink-0"
          title="Send message"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 animate-spin text-black" />
          ) : (
            <Send className="w-4 h-4 text-black" />
          )}
        </button>
      </div>
    </div>
  );
};
