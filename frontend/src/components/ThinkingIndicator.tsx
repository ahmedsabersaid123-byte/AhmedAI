import type { FC } from 'react';
import type { ThinkingEffectId } from '../types/ahmedai';

interface ThinkingIndicatorProps {
  effect: ThinkingEffectId;
  label?: string;
}

export const ThinkingIndicator: FC<ThinkingIndicatorProps> = ({ effect, label }) => (
  <div
    className="flex items-center gap-2.5 text-sm"
    style={{ color: 'var(--text-secondary)' }}
    role="status"
    aria-live="polite"
  >
    {effect === 'dots' && (
      <span className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="think-dot w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-primary)', animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </span>
    )}
    {effect === 'pulse' && (
      <span
        className="think-pulse w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: 'var(--accent-primary)' }}
        aria-hidden="true"
      />
    )}
    {effect === 'cursor' && (
      <span
        className="stream-caret"
        style={{ marginInlineStart: 0, backgroundColor: 'var(--accent-primary)' }}
        aria-hidden="true"
      />
    )}
    {label && <span>{label}</span>}
  </div>
);
