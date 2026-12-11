import React, { useState } from 'react';
import { Copy, Check, FileCode, Split, AlignLeft } from 'lucide-react';

interface DiffViewerProps {
  filePath: string;
  unifiedDiff: string;
  originalCode: string;
  fixedCode: string;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  filePath,
  unifiedDiff,
  originalCode,
  fixedCode,
}) => {
  const [viewMode, setViewMode] = useState<'diff' | 'fixed' | 'original'>('diff');
  const [copied, setCopied] = useState(false);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderDiffLines = () => {
    if (!unifiedDiff || !unifiedDiff.trim()) {
      return (
        <div className="p-6 text-center text-slate-500 font-mono text-xs">
          No diff content available.
        </div>
      );
    }

    const lines = unifiedDiff.split('\n');
    let oldLineNum = 0;
    let newLineNum = 0;

    return (
      <div className="font-mono text-xs leading-relaxed overflow-x-auto divide-y divide-slate-800/40">
        {lines.map((line, idx) => {
          // Parse chunk header @@ -old,count +new,count @@
          const hunkMatch = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
          if (hunkMatch) {
            oldLineNum = parseInt(hunkMatch[1], 10);
            newLineNum = parseInt(hunkMatch[2], 10);
            return (
              <div
                key={idx}
                className="bg-indigo-950/30 text-indigo-400 px-4 py-1.5 flex items-center gap-4 select-none font-semibold text-[11px] border-y border-indigo-900/40"
              >
                <span className="w-16 text-center text-indigo-400/80">...</span>
                <span>{line}</span>
              </div>
            );
          }

          if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('diff --git')) {
            return (
              <div
                key={idx}
                className="bg-slate-900/80 text-slate-400 px-4 py-1 select-none text-[11px] font-semibold"
              >
                {line}
              </div>
            );
          }

          if (line.startsWith('+')) {
            const currentNew = newLineNum++;
            return (
              <div
                key={idx}
                className="flex items-start bg-emerald-950/35 hover:bg-emerald-950/50 text-emerald-300 transition-colors border-l-2 border-emerald-500"
              >
                <div className="w-10 px-2 py-0.5 text-right select-none text-slate-600 border-r border-slate-800/60 shrink-0 text-[11px]">
                  {/* blank for old line */}
                </div>
                <div className="w-10 px-2 py-0.5 text-right select-none text-emerald-500/80 border-r border-slate-800/60 shrink-0 text-[11px]">
                  {currentNew}
                </div>
                <div className="px-3 py-0.5 whitespace-pre font-mono flex-1 min-w-0 overflow-x-auto">
                  <span className="select-none text-emerald-500 mr-2 font-bold">+</span>
                  {line.slice(1)}
                </div>
              </div>
            );
          }

          if (line.startsWith('-')) {
            const currentOld = oldLineNum++;
            return (
              <div
                key={idx}
                className="flex items-start bg-rose-950/35 hover:bg-rose-950/50 text-rose-300 transition-colors border-l-2 border-rose-500"
              >
                <div className="w-10 px-2 py-0.5 text-right select-none text-rose-500/80 border-r border-slate-800/60 shrink-0 text-[11px]">
                  {currentOld}
                </div>
                <div className="w-10 px-2 py-0.5 text-right select-none text-slate-600 border-r border-slate-800/60 shrink-0 text-[11px]">
                  {/* blank for new line */}
                </div>
                <div className="px-3 py-0.5 whitespace-pre font-mono flex-1 min-w-0 overflow-x-auto">
                  <span className="select-none text-rose-500 mr-2 font-bold">-</span>
                  {line.slice(1)}
                </div>
              </div>
            );
          }

          // Context line
          const currentOld = oldLineNum ? oldLineNum++ : '';
          const currentNew = newLineNum ? newLineNum++ : '';

          return (
            <div
              key={idx}
              className="flex items-start hover:bg-slate-900/40 text-slate-300 transition-colors"
            >
              <div className="w-10 px-2 py-0.5 text-right select-none text-slate-600 border-r border-slate-800/60 shrink-0 text-[11px]">
                {currentOld}
              </div>
              <div className="w-10 px-2 py-0.5 text-right select-none text-slate-600 border-r border-slate-800/60 shrink-0 text-[11px]">
                {currentNew}
              </div>
              <div className="px-3 py-0.5 whitespace-pre font-mono flex-1 min-w-0 overflow-x-auto">
                <span className="select-none text-transparent mr-2"> </span>
                {line.startsWith(' ') ? line.slice(1) : line}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderCodeWithLineNumbers = (code: string) => {
    const lines = code.split('\n');
    return (
      <div className="font-mono text-xs leading-relaxed overflow-x-auto divide-y divide-slate-800/40">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className="flex items-start hover:bg-slate-900/40 text-slate-300 transition-colors"
          >
            <div className="w-12 px-2 py-0.5 text-right select-none text-slate-600 border-r border-slate-800/60 shrink-0 text-[11px]">
              {idx + 1}
            </div>
            <div className="px-3 py-0.5 whitespace-pre font-mono flex-1 min-w-0 overflow-x-auto">
              {line || ' '}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#090D14] overflow-hidden shadow-xl">
      {/* Viewer Header */}
      <div className="px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <FileCode className="w-4 h-4 text-indigo-400" />
          <span className="text-xs font-mono font-medium text-slate-200">{filePath}</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-lg bg-slate-950/80 p-0.5 border border-slate-800 text-xs">
            <button
              onClick={() => setViewMode('diff')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${
                viewMode === 'diff'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Split className="w-3.5 h-3.5" />
              Unified Diff
            </button>
            <button
              onClick={() => setViewMode('fixed')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${
                viewMode === 'fixed'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
              Fixed Code
            </button>
            <button
              onClick={() => setViewMode('original')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${
                viewMode === 'original'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
              Original Code
            </button>
          </div>

          {/* Copy Button */}
          <button
            onClick={() =>
              handleCopy(
                viewMode === 'diff'
                  ? unifiedDiff
                  : viewMode === 'fixed'
                  ? fixedCode
                  : originalCode
              )
            }
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 border border-slate-700/60 text-[11px] transition-colors"
            title="Copy to clipboard"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-slate-400" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code / Diff Body */}
      <div className="max-h-[460px] overflow-y-auto">
        {viewMode === 'diff' && renderDiffLines()}
        {viewMode === 'fixed' && renderCodeWithLineNumbers(fixedCode)}
        {viewMode === 'original' && renderCodeWithLineNumbers(originalCode)}
      </div>
    </div>
  );
};

