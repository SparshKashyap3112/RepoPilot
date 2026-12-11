import React, { useState } from 'react';
import {
  FileCode,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Sparkles,
  Search,
} from 'lucide-react';
import type { SourceCitation } from '../../types/chat';

interface SourceEvidencePanelProps {
  sources: SourceCitation[];
  isOpen: boolean;
  onToggle: () => void;
}

function getFileName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  return parts[parts.length - 1] || normalized;
}

function parseRetrievalModes(source: SourceCitation): Array<'semantic' | 'keyword' | 'hybrid'> {
  if (source.retrievalTypes && source.retrievalTypes.length > 0) {
    const normalized = source.retrievalTypes.map((t) => t.toLowerCase());
    const modes: Array<'semantic' | 'keyword' | 'hybrid'> = [];
    if (normalized.some((t) => t.includes('semantic') || t.includes('vector'))) {
      modes.push('semantic');
    }
    if (normalized.some((t) => t.includes('keyword') || t.includes('bm25'))) {
      modes.push('keyword');
    }
    return modes.length > 0 ? modes : ['hybrid'];
  }

  const rel = (source.relevance || '').toLowerCase();
  const modes: Array<'semantic' | 'keyword' | 'hybrid'> = [];
  if (rel.includes('semantic') || rel.includes('vector')) modes.push('semantic');
  if (rel.includes('keyword') || rel.includes('bm25')) modes.push('keyword');
  return modes.length > 0 ? modes : ['hybrid'];
}

export const SourceEvidencePanel: React.FC<SourceEvidencePanelProps> = ({
  sources,
  isOpen,
  onToggle,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [copiedPathIdx, setCopiedPathIdx] = useState<number | null>(null);

  if (!sources || sources.length === 0) return null;

  const handlePillClick = (idx: number) => {
    if (!isOpen) {
      onToggle();
      setSelectedIndex(idx);
    } else if (selectedIndex === idx) {
      setSelectedIndex(null);
    } else {
      setSelectedIndex(idx);
    }
  };

  const handleCopyPath = async (e: React.MouseEvent, filePath: string, idx: number) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(filePath);
      setCopiedPathIdx(idx);
      setTimeout(() => setCopiedPathIdx(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mt-4 pt-3.5 border-t border-white/[0.07] space-y-2.5">
      {/* Compact Header & Pill Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-300 hover:text-white transition-colors cursor-pointer"
        >
          <FileCode className="w-3.5 h-3.5 text-[#B7FF55]" />
          <span>Sources &amp; Evidence ({sources.length})</span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          )}
        </button>

        {/* Non-clipped wrapping pill strip for quick inspection */}
        <div className="flex flex-wrap items-center gap-1.5">
          {sources.map((src, idx) => {
            const modes = parseRetrievalModes(src);
            const isActive = isOpen && selectedIndex === idx;
            return (
              <button
                key={`${src.filePath}-${src.startLine}-${idx}`}
                type="button"
                onClick={() => handlePillClick(idx)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border transition-all cursor-pointer max-w-full ${
                  isActive
                    ? 'bg-[#B7FF55]/15 border-[#B7FF55]/50 text-[#B7FF55]'
                    : 'bg-[#1A1A1F] hover:bg-[#222229] border-white/[0.07] text-zinc-300'
                }`}
                title={`${src.filePath} (L${src.startLine}–L${src.endLine})`}
              >
                <span className="truncate max-w-[160px]">{getFileName(src.filePath)}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/40 text-zinc-400 shrink-0">
                  L{src.startLine}–{src.endLine}
                </span>
                <span className="flex items-center gap-0.5 shrink-0">
                  {modes.includes('semantic') && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#B7FF55]"
                      title="Semantic retrieval"
                    />
                  )}
                  {modes.includes('keyword') && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#FF9F1C]"
                      title="Keyword retrieval"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Full Evidence Cards */}
      {isOpen && (
        <div className="space-y-2 pt-1">
          {sources.map((src, idx) => {
            const modes = parseRetrievalModes(src);
            const isExpanded = selectedIndex === null || selectedIndex === idx;
            const showSnippet = selectedIndex === idx && Boolean(src.snippet);

            if (!isExpanded && selectedIndex !== null) {
              return null;
            }

            return (
              <div
                key={`card-${src.filePath}-${src.startLine}-${idx}`}
                onClick={() => setSelectedIndex(selectedIndex === idx ? null : idx)}
                className={`rounded-xl border p-3 transition-all cursor-pointer ${
                  selectedIndex === idx
                    ? 'bg-[#15151A] border-[#B7FF55]/35'
                    : 'bg-[#111115] border-white/[0.06] hover:border-white/15'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-xs font-mono text-white font-semibold break-all">
                      {src.filePath}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyPath(e, src.filePath, idx)}
                      className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
                      title="Copy file path"
                    >
                      {copiedPathIdx === idx ? (
                        <Check className="w-3 h-3 text-[#B7FF55]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {modes.map((mode) => (
                      <span
                        key={mode}
                        className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border uppercase ${
                          mode === 'semantic'
                            ? 'bg-[#B7FF55]/10 text-[#B7FF55] border-[#B7FF55]/25'
                            : mode === 'keyword'
                            ? 'bg-[#FF9F1C]/10 text-[#FF9F1C] border-[#FF9F1C]/25'
                            : 'bg-white/5 text-zinc-300 border-white/10'
                        }`}
                      >
                        {mode === 'semantic' ? (
                          <Sparkles className="w-2.5 h-2.5" />
                        ) : (
                          <Search className="w-2.5 h-2.5" />
                        )}
                        <span>{mode}</span>
                      </span>
                    ))}

                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1C1C22] text-zinc-300 border border-white/10">
                      Lines {src.startLine}–{src.endLine}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-1.5 text-[11px] text-zinc-400 font-mono">
                  <span>{src.relevance}</span>
                  {src.snippet && (
                    <span className="text-[10px] text-[#B7FF55]/80">
                      {showSnippet ? 'Hide snippet' : 'Inspect snippet'}
                    </span>
                  )}
                </div>

                {showSnippet && src.snippet && (
                  <pre
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 p-3 rounded-lg bg-[#09090B] border border-white/[0.06] font-mono text-[11.5px] leading-relaxed text-zinc-300 overflow-x-auto max-h-64 cursor-text"
                  >
                    {src.snippet}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
