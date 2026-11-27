import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { CopyIcon, CheckIcon } from './Icons';

interface MessageRendererProps {
  content: string;
}

function CodeBlockWithCopy({ language, code, ...props }: { language: string; code: string; [key: string]: any }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Failed to copy code:', e);
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-gold-500/20 bg-obsidian-950/90 shadow-lg">
      <div className="bg-obsidian-900/90 px-3.5 py-1.5 flex items-center justify-between border-b border-white/[0.06]">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-gold-400/90">
          {language || 'código'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded text-gray-400 hover:text-gold-300 hover:bg-gold-500/10 transition-colors"
          title="Copiar código"
        >
          {copied ? (
            <>
              <CheckIcon className="w-3 h-3 text-gold-400" />
              <span className="text-gold-400">Copiado</span>
            </>
          ) : (
            <>
              <CopyIcon className="w-3 h-3" />
              <span>Copiar</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={atomDark}
        customStyle={{
          margin: 0,
          padding: '0.85rem 1rem',
          backgroundColor: '#07090D',
          fontSize: '0.8125rem',
          lineHeight: '1.6',
        }}
        {...props}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

export default function MessageRenderer({ content }: MessageRendererProps) {
  return (
    <div className="prose prose-invert max-w-none text-sm text-gray-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : 'text';
            const codeString = String(children).replace(/\n$/, '');

            if (inline) {
              return (
                <code
                  className="bg-obsidian-800 text-gold-300 px-1.5 py-0.5 rounded font-mono text-xs border border-gold-500/20 font-semibold"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            return (
              <CodeBlockWithCopy
                language={language}
                code={codeString}
                {...props}
              />
            );
          },

          p({ children }: any) {
            return <p className="my-2 leading-relaxed text-gray-200">{children}</p>;
          },

          ul({ children }: any) {
            return <ul className="list-none my-2 space-y-1.5 text-gray-200 pl-1">{children}</ul>;
          },

          ol({ children }: any) {
            return <ol className="list-decimal list-inside my-2 space-y-1.5 text-gray-200 pl-1">{children}</ol>;
          },

          li({ children }: any) {
            return (
              <li className="flex items-start gap-2 text-gray-200">
                <span className="text-gold-400 font-bold text-xs mt-1">◆</span>
                <span className="flex-1">{children}</span>
              </li>
            );
          },

          strong({ children }: any) {
            return <strong className="font-bold text-gold-200">{children}</strong>;
          },

          em({ children }: any) {
            return <em className="italic text-gray-300">{children}</em>;
          },

          h1({ children }: any) {
            return (
              <h1 className="text-lg md:text-xl font-bold my-3 text-gold-gradient tracking-tight border-b border-gold-500/20 pb-1">
                {children}
              </h1>
            );
          },

          h2({ children }: any) {
            return (
              <h2 className="text-base md:text-lg font-bold my-2.5 text-gold-300 tracking-tight">
                {children}
              </h2>
            );
          },

          h3({ children }: any) {
            return (
              <h3 className="text-sm md:text-base font-semibold my-2 text-gold-400 tracking-tight">
                {children}
              </h3>
            );
          },

          blockquote({ children }: any) {
            return (
              <blockquote className="border-l-2 border-gold-500 bg-gold-500/5 px-3 py-1.5 my-2.5 rounded-r-lg text-gray-300 italic">
                {children}
              </blockquote>
            );
          },

          a({ href, children }: any) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold-400 hover:text-gold-200 underline underline-offset-2 transition-colors font-medium"
              >
                {children}
              </a>
            );
          },

          hr() {
            return <hr className="my-4 border-gold-500/20" />;
          },

          table({ children }: any) {
            return (
              <div className="overflow-x-auto my-3 rounded-lg border border-gold-500/20">
                <table className="min-w-full divide-y divide-gold-500/20 text-xs">
                  {children}
                </table>
              </div>
            );
          },

          thead({ children }: any) {
            return <thead className="bg-obsidian-850 text-gold-300">{children}</thead>;
          },

          tbody({ children }: any) {
            return <tbody className="divide-y divide-white/[0.04] bg-obsidian-900/60">{children}</tbody>;
          },

          tr({ children }: any) {
            return <tr className="hover:bg-gold-500/5 transition-colors">{children}</tr>;
          },

          td({ children }: any) {
            return <td className="px-3 py-2 text-gray-300">{children}</td>;
          },

          th({ children }: any) {
            return <th className="px-3 py-2 text-gold-300 font-semibold text-left">{children}</th>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
