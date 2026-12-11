import React, { useState } from 'react';
import {
  Bot,
  User,
  Copy,
  Check,
  RotateCcw,
  FileCode,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type { ChatMessage } from '../../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SourceEvidencePanel } from './SourceEvidencePanel';

interface ChatMessageItemProps {
  message: ChatMessage;
  onRegenerate?: (question: string) => void;
  isGenerating?: boolean;
}

export const ChatMessageItem: React.FC<ChatMessageItemProps> = ({
  message,
  onRegenerate,
  isGenerating = false,
}) => {
  const [copiedAnswer, setCopiedAnswer] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const handleCopyAnswer = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedAnswer(true);
      setTimeout(() => setCopiedAnswer(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (message.sender === 'user') {
    return (
      <div className="flex justify-end items-start gap-3">
        <div className="max-w-2xl rounded-2xl rounded-tr-sm bg-[#1D1D22] border border-white/[0.08] px-4 py-3 text-zinc-100 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between gap-4 text-[10px] font-mono text-zinc-400">
            <span className="font-semibold text-zinc-300">You</span>
            <span>{message.timestamp}</span>
          </div>
          <div className="text-[13.5px] leading-relaxed whitespace-pre-wrap font-sans text-zinc-100">
            {message.text}
          </div>
        </div>

        <div className="w-8 h-8 rounded-full bg-[#1C1C21] border border-white/10 flex items-center justify-center text-zinc-300 shrink-0 mt-0.5">
          <User className="w-4 h-4" />
        </div>
      </div>
    );
  }

  const hasSources = Boolean(message.sources && message.sources.length > 0);

  return (
    <div className="group flex items-start gap-3.5 w-full">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
          message.isError
            ? 'bg-[#FF5C5C]/15 border-[#FF5C5C]/30 text-[#FF5C5C]'
            : 'bg-[#B7FF55]/15 border-[#B7FF55]/30 text-[#B7FF55]'
        }`}
      >
        {message.isError ? (
          <AlertTriangle className="w-4 h-4" />
        ) : (
          <Bot className="w-4 h-4" />
        )}
      </div>

      {/* Assistant column spans generously up to max-w-4xl for crisp tables & code */}
      <div
        className={`flex-1 min-w-0 max-w-4xl rounded-[22px] border p-5 transition-colors ${
          message.isError
            ? 'bg-[#FF5C5C]/[0.05] border-[#FF5C5C]/25 text-zinc-200'
            : 'bg-[#141418] border-white/[0.07] text-zinc-100 shadow-md'
        }`}
      >
        {/* Header Row + Hover/Focus Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 text-[11px] font-mono">
            <span className="font-bold text-white tracking-wide">RepoPilot AI</span>
            <span className="text-zinc-600">•</span>
            <span className="text-zinc-500">{message.timestamp}</span>
          </div>

          <div className="flex items-center gap-1.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
            {hasSources && (
              <button
                type="button"
                onClick={() => setSourcesOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border transition-colors cursor-pointer ${
                  sourcesOpen
                    ? 'bg-[#B7FF55]/15 border-[#B7FF55]/40 text-[#B7FF55]'
                    : 'bg-[#1B1B21] hover:bg-[#23232B] border-white/[0.06] text-zinc-300'
                }`}
                title="Toggle source citations"
              >
                <FileCode className="w-3 h-3" />
                <span>Sources ({message.sources?.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyAnswer}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B21] hover:bg-[#23232B] border border-white/[0.06] text-[11px] font-mono text-zinc-300 hover:text-white transition-colors cursor-pointer"
              title="Copy full response"
            >
              {copiedAnswer ? (
                <>
                  <Check className="w-3 h-3 text-[#B7FF55]" />
                  <span className="text-[#B7FF55]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {onRegenerate && message.promptQuestion && (
              <button
                type="button"
                onClick={() => onRegenerate(message.promptQuestion!)}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B21] hover:bg-[#23232B] border border-white/[0.06] text-[11px] font-mono text-zinc-300 hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
                title="Regenerate response"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        </div>

        {/* Rich GFM Markdown Body */}
        <MarkdownRenderer content={message.text} isStreaming={message.isStreaming} />

        {/* Collapsible RAG Evidence & Citations */}
        {hasSources && (
          <SourceEvidencePanel
            sources={message.sources!}
            isOpen={sourcesOpen}
            onToggle={() => setSourcesOpen((prev) => !prev)}
          />
        )}
      </div>
    </div>
  );
};

export const ThinkingIndicator: React.FC = () => {
  return (
    <div className="flex items-start gap-3.5 w-full">
      <div className="w-8 h-8 rounded-full bg-[#B7FF55]/15 border border-[#B7FF55]/30 flex items-center justify-center text-[#B7FF55] shrink-0 mt-0.5">
        <Sparkles className="w-4 h-4 animate-pulse" />
      </div>

      <div className="flex-1 max-w-3xl rounded-[22px] border border-white/[0.07] bg-[#141418] p-5 space-y-3">
        <div className="flex items-center gap-2.5 text-xs font-mono text-[#B7FF55]">
          <span className="inline-flex gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B7FF55] animate-bounce [animation-delay:0ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#B7FF55] animate-bounce [animation-delay:150ms]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF9F1C] animate-bounce [animation-delay:300ms]" />
          </span>
          <span>Retrieving semantic &amp; keyword chunks and synthesizing answer...</span>
        </div>

        <div className="space-y-2 pt-1 animate-pulse">
          <div className="h-3 w-3/4 rounded-full bg-white/[0.06]" />
          <div className="h-3 w-full rounded-full bg-white/[0.05]" />
          <div className="h-3 w-5/6 rounded-full bg-white/[0.04]" />
        </div>
      </div>
    </div>
  );
};
