import { useState, type FC, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

interface StreamingTextProps {
  content: string;
  isStreaming?: boolean;
}

type Block =
  | { type: 'text'; text: string }
  | { type: 'code'; lang: string; code: string };

function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  const re = /```([^\n`]*)\n?([\s\S]*?)(```|$)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) blocks.push({ type: 'text', text: src.slice(last, m.index) });
    blocks.push({ type: 'code', lang: m[1].trim(), code: m[2].replace(/\n$/, '') });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < src.length) blocks.push({ type: 'text', text: src.slice(last) });
  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function renderText(text: string, keyPrefix: string): ReactNode[] {
  return text
    .split(/\n{2,}/)
    .map((chunk) => chunk.replace(/^\n+|\n+$/g, ''))
    .filter(Boolean)
    .map((chunk, i) => {
      const lines = chunk.split('\n');
      const isUl = lines.every((l) => /^\s*[-*•]\s+/.test(l));
      const isOl = lines.every((l) => /^\s*\d+[.)]\s+/.test(l));
      if (isUl || isOl) {
        const Tag = isUl ? 'ul' : 'ol';
        return (
          <Tag key={`${keyPrefix}-${i}`} dir="auto">
            {lines.map((l, j) => (
              <li key={j}>{renderInline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ''))}</li>
            ))}
          </Tag>
        );
      }
      return (
        <p key={`${keyPrefix}-${i}`} dir="auto">
          {renderInline(chunk)}
        </p>
      );
    });
}

const CodeBlock: FC<{ lang: string; code: string }> = ({ lang, code }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard may be blocked on some webviews
    }
  };

  return (
    <div className="code-block">
      <div className="code-head">
        <span className="code-lang">{lang || 'code'}</span>
        <button type="button" className="code-copy" onClick={copy} aria-label="نسخ الكود">
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="code-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const StreamingText: FC<StreamingTextProps> = ({ content, isStreaming }) => {
  const blocks = parseBlocks(content);
  return (
    <div className="msg-body">
      {blocks.map((b, i) =>
        b.type === 'code' ? (
          <CodeBlock key={i} lang={b.lang} code={b.code} />
        ) : (
          renderText(b.text, `t${i}`)
        )
      )}
      {isStreaming && content && <span className="stream-caret" aria-hidden="true" />}
    </div>
  );
};
