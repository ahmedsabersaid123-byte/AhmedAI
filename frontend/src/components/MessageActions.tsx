import { useState, type FC } from 'react';
import { Check, Copy, RotateCw } from 'lucide-react';

interface MessageActionsProps {
  content: string;
  onRetry?: () => void;
}

export const MessageActions: FC<MessageActionsProps> = ({ content, onRetry }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard may be blocked on some webviews
    }
  };

  const btn = 'p-2 rounded-lg transition-colors hover:opacity-80';

  return (
    <div className="flex items-center gap-0.5 mt-1 -ms-2" style={{ color: 'var(--text-muted)' }}>
      <button type="button" onClick={handleCopy} aria-label="نسخ الرد" className={btn}>
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </button>
      {onRetry && (
        <button type="button" onClick={onRetry} aria-label="إعادة المحاولة" className={btn}>
          <RotateCw className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
