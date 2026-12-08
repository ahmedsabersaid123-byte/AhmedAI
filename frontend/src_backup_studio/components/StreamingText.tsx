import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface StreamingTextProps {
  content: string;
  isStreaming?: boolean;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored on restricted webviews
    }
  };

  return (
    <div
      className="my-3 rounded-xl overflow-hidden border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      dir="ltr"
    >
      <div
        className="flex items-center justify-between px-3.5 py-2 text-xs border-b"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <span className="font-mono uppercase tracking-wider text-[11px]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors hover:opacity-80"
          style={{ color: 'var(--text-primary)' }}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed">
        <code style={{ color: 'var(--text-primary)' }}>{code}</code>
      </pre>
    </div>
  );
};

export const StreamingText: React.FC<StreamingTextProps> = ({ content, isStreaming }) => {
  const segments = content.split(/(```[\s\S]*?```)/g);

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-bold" style={{ color: 'var(--text-primary)' }}>
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={i}
            dir="ltr"
            className="px-1.5 py-0.5 mx-0.5 rounded text-[0.88em] font-mono border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };
  const renderTextBlock = (block: string, blockIdx: number) => {
    const lines = block.split('\n');
    return (
      <div key={blockIdx} className="space-y-2">
        {lines.map((line, lineIdx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={lineIdx} className="h-1" />;

          if (trimmed.startsWith('### ')) {
            return (
              <h3
                key={lineIdx}
                className="text-base font-bold pt-2"
                style={{ color: 'var(--text-primary)' }}
              >
                {renderInline(trimmed.slice(4))}
              </h3>
            );
          }
          if (trimmed.startsWith('## ')) {
            return (
              <h2
                key={lineIdx}
                className="text-lg font-extrabold pt-2"
                style={{ color: 'var(--text-primary)' }}
              >
                {renderInline(trimmed.slice(3))}
              </h2>
            );
          }
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            return (
              <div key={lineIdx} className="flex items-start gap-2.5 ps-1">
                <span
                  className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--logo-secondary)' }}
                />
                <p className="leading-relaxed text-[15px]">{renderInline(trimmed.slice(2))}</p>
              </div>
            );
          }
          if (/^\d+\.\s/.test(trimmed)) {
            const match = trimmed.match(/^(\d+\.)\s(.*)$/);
            if (match) {
              return (
                <div key={lineIdx} className="flex items-start gap-2 ps-1">
                  <span
                    className="font-mono text-xs font-bold mt-1 shrink-0"
                    style={{ color: 'var(--logo-secondary)' }}
                  >
                    {match[1]}
                  </span>
                  <p className="leading-relaxed text-[15px]">{renderInline(match[2])}</p>
                </div>
              );
            }
          }

          const isLastActiveLine = isStreaming && lineIdx === lines.length - 1;
          return (
            <p
              key={lineIdx}
              className={`leading-relaxed text-[15px] ${
                isLastActiveLine ? 'str-focus-sharpen' : ''
              }`}
            >
              {renderInline(line)}
            </p>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ color: 'var(--text-primary)' }} className="break-words">
      {segments.map((segment, index) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={index} language={lang} code={code} />;
        }
        return renderTextBlock(segment, index);
      })}
    </div>
  );
};
