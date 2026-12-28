'use client';

import { isValidElement, useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return '';
}

function CodeBlock({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false);

  const codeEl = isValidElement<{ className?: string; children?: ReactNode }>(children)
    ? children
    : null;
  const match = /language-([\w-]+)/.exec(codeEl?.props?.className ?? '');
  const language = match?.[1] ?? 'text';
  const rawCode = extractText(children).replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors on restricted contexts
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#2a2a31] bg-[#0e0e11]">
      <div className="flex items-center justify-between border-b border-[#222228] bg-[#141418] px-3.5 py-2 text-xs text-[#8b949e]">
        <span className="font-mono uppercase tracking-wider">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[#c9d1d9] transition-colors hover:bg-[#222228] hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#ff3b3b]" /> Disalin
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" /> Salin kode
            </>
          )}
        </button>
      </div>
      <pre className="rz-code-pre overflow-x-auto p-4 font-mono text-[#e6edf3]">
        {children}
      </pre>
    </div>
  );
}

const markdownComponents: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ className, children, ...props }) => (
    <code
      className={
        className
          ? className
          : 'rounded-md border border-[#2b2b33] bg-[#18181d] px-1.5 py-0.5 font-mono text-[0.86em] text-[#ff6b6b]'
      }
      {...props}
    >
      {children}
    </code>
  ),
  h1: ({ children }) => (
    <h1 className="mb-3 mt-5 text-xl font-bold tracking-tight text-white">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2.5 mt-4 border-b border-[#23232a] pb-1.5 text-lg font-semibold text-white">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-3.5 text-base font-semibold text-[#f3f4f6]">{children}</h3>
  ),
  p: ({ children }) => <p className="mb-3 leading-7 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1.5 pl-5 marker:text-[#ff3b3b]">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1.5 pl-5 marker:text-[#ff3b3b]">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-[#ff3b3b] bg-[#141418] px-4 py-2.5 text-[#c9d1d9] rounded-r-lg">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-xl border border-[#2a2a31]">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-[#16161b] text-white">{children}</thead>,
  th: ({ children }) => (
    <th className="border-b border-[#2a2a31] px-3.5 py-2.5 font-semibold">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-b border-[#1e1e24] px-3.5 py-2 text-[#d0d7de]">{children}</td>
  ),
  hr: () => <hr className="my-4 border-[#24242b]" />,
  a: ({ href, children }) => {
    const isSafe = typeof href === 'string' && /^(https?:\/\/|mailto:)/i.test(href);
    if (!isSafe) return <span>{children}</span>;
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#ff5c5c] underline decoration-[#ff3b3b]/40 underline-offset-4 transition-colors hover:text-[#ff8080]"
      >
        {children}
      </a>
    );
  },
};

export default function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="min-w-0 break-words text-[0.95rem] text-[#e6edf3]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}