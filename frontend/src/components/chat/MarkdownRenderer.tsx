import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, Terminal } from 'lucide-react';
import type { Components } from 'react-markdown';

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

/**
 * Recursively extracts plain text from React nodes (including rehype-highlight span trees)
 * so the Copy button captures exact source code without markup.
 */
function extractPlainText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join('');
  }
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return extractPlainText(props?.children);
  }
  return '';
}

/**
 * Detects language identifier from the inner <code> element's className.
 */
function extractLanguage(node: React.ReactNode): string {
  if (React.isValidElement(node)) {
    const props = node.props as { className?: string; children?: React.ReactNode };
    const cls = props?.className || '';
    const match = cls.match(/language-([a-zA-Z0-9_+-]+)/);
    if (match?.[1]) {
      return match[1].toLowerCase();
    }
  }
  return 'code';
}

/**
 * Stabilizes incomplete Markdown tokens during streaming (e.g. unclosed fenced code blocks)
 * so partial chunks do not flash broken formatting or swallow trailing text.
 */
function stabilizeStreamingMarkdown(raw: string, isStreaming?: boolean): string {
  if (!isStreaming) return raw;

  let text = raw;
  const fenceMatches = text.match(/^```/gm);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    text = `${text}\n\`\`\``;
  }
  return text;
}

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [copied, setCopied] = useState(false);

  const plainCode = useMemo(() => extractPlainText(children).replace(/\n$/, ''), [children]);
  const language = useMemo(() => extractLanguage(children), [children]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <div className="my-4 rounded-2xl border border-white/[0.08] bg-[#0A0A0D] overflow-hidden shadow-lg">
      <div className="flex items-center justify-between px-4 py-2 bg-[#141418] border-b border-white/[0.06]">
        <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
          <Terminal className="w-3.5 h-3.5 text-[#B7FF55]" />
          <span className="uppercase tracking-wider font-semibold text-zinc-300">
            {language}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1C1C22] hover:bg-[#27272F] border border-white/[0.06] text-[11px] font-mono text-zinc-300 hover:text-white transition-colors cursor-pointer"
          aria-label="Copy code block"
        >
          {copied ? (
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
      </div>

      <pre className="p-4 overflow-x-auto text-[12.5px] leading-relaxed font-mono text-zinc-200 m-0">
        {children}
      </pre>
    </div>
  );
};

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="font-heading text-lg font-bold text-white tracking-tight mt-5 mb-2.5 pb-1.5 border-b border-white/[0.08] first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-heading text-base font-bold text-white tracking-tight mt-5 mb-2 pb-1 border-b border-white/[0.06] first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-heading text-sm font-bold text-[#E4E4E7] tracking-tight mt-4 mb-1.5 first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#B7FF55] mt-3.5 mb-1.5 first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="text-[13.5px] leading-relaxed text-zinc-200 my-2.5 first:mt-0 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="my-2.5 pl-5 space-y-1.5 list-disc marker:text-[#B7FF55] text-[13.5px] leading-relaxed text-zinc-200">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2.5 pl-5 space-y-1.5 list-decimal marker:text-[#FF9F1C] marker:font-mono marker:text-xs text-[13.5px] leading-relaxed text-zinc-200">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-3.5 pl-4 pr-3 py-2 border-l-2 border-[#B7FF55] bg-[#141418] rounded-r-xl text-zinc-300 text-[13px] italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-white/[0.08]" />,
  strong: ({ children }) => <strong className="font-bold text-white">{children}</strong>,
  em: ({ children }) => <em className="italic text-zinc-300">{children}</em>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#B7FF55] hover:underline underline-offset-2 break-all"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0D0D10] shadow-inner">
      <table className="w-full text-left border-collapse text-[12.5px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#16161B] border-b border-white/[0.08] text-zinc-200 font-heading text-[11px] uppercase tracking-wider">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-white/[0.05] text-zinc-300">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="hover:bg-white/[0.025] transition-colors">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="px-3.5 py-2.5 font-semibold text-zinc-100 whitespace-nowrap">{children}</th>
  ),
  td: ({ children }) => (
    <td className="px-3.5 py-2.5 align-top leading-relaxed text-zinc-300">{children}</td>
  ),
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ className, children, ...props }) => {
    const isCodeBlock =
      Boolean(className && /(language-|hljs)/.test(className)) ||
      String(children).includes('\n');

    if (isCodeBlock) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }

    return (
      <code className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#222228] border border-white/[0.07] text-[#B7FF55] font-mono text-[12px] break-words">
        {children}
      </code>
    );
  },
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  isStreaming = false,
}) => {
  const normalized = useMemo(
    () => stabilizeStreamingMarkdown(content || '', isStreaming),
    [content, isStreaming]
  );

  return (
    <div className="repopilot-markdown min-w-0 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize, rehypeHighlight]}
        components={markdownComponents}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
};
