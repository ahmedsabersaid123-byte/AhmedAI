import type React from 'react';
import type { ThinkingEffectId } from '../types/ahmedai';

interface ThinkingIndicatorProps {
  effect: ThinkingEffectId;
  label?: string;
  compact?: boolean;
}

export const ThinkingIndicator: React.FC<ThinkingIndicatorProps> = ({
  effect,
  label,
  compact = false,
}) => {
  const renderVisual = () => {
    switch (effect) {
      case 'thk-02':
        return <div className="thk-liquid-orb" aria-hidden="true" />;

      case 'thk-01':
        return <div className="thk-luminous-orb" aria-hidden="true" />;

      case 'thk-03':
        return (
          <div className="relative w-6 h-6 flex items-center justify-center" aria-hidden="true">
            <span
              className="thk-plasma-outer absolute inset-0 rounded-full border-2 border-dashed"
              style={{ borderColor: 'var(--thinking-color)' }}
            />
            <span
              className="thk-plasma-inner w-3 h-3 rounded-full"
              style={{
                background: 'var(--thinking-color)',
                boxShadow: '0 0 10px var(--thinking-color)',
              }}
            />
          </div>
        );

      case 'thk-04':
        return (
          <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true">
            <line x1="4" y1="11" x2="13" y2="4" stroke="var(--border-strong)" strokeWidth="1.2" />
            <line x1="4" y1="11" x2="13" y2="18" stroke="var(--border-strong)" strokeWidth="1.2" />
            <line x1="13" y1="4" x2="22" y2="11" stroke="var(--border-strong)" strokeWidth="1.2" />
            <line x1="13" y1="18" x2="22" y2="11" stroke="var(--border-strong)" strokeWidth="1.2" />
            <circle cx="4" cy="11" r="2.5" fill="var(--thinking-color)" className="thk-neural-dot-1" />
            <circle cx="13" cy="4" r="2.5" fill="var(--thinking-color)" className="thk-neural-dot-2" />
            <circle cx="13" cy="18" r="2.5" fill="var(--thinking-color)" className="thk-neural-dot-3" />
            <circle cx="22" cy="11" r="2.5" fill="var(--thinking-color)" className="thk-neural-dot-4" />
          </svg>
        );

      case 'thk-05':
        return (
          <div className="flex items-center gap-1 h-5" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className={`w-1 h-4 rounded-full thk-wave-bar-${idx}`}
                style={{ backgroundColor: 'var(--thinking-color)' }}
              />
            ))}
          </div>
        );

      case 'thk-07':
        return (
          <div className="relative w-6 h-6 flex items-center justify-center" aria-hidden="true">
            <span
              className="thk-plasma-outer absolute inset-0 rounded-full border-2 border-t-transparent"
              style={{ borderColor: 'var(--thinking-color)', borderTopColor: 'transparent' }}
            />
            <span
              className="thk-plasma-inner absolute inset-1.5 rounded-full border border-b-transparent"
              style={{ borderColor: 'var(--logo-secondary)', borderBottomColor: 'transparent' }}
            />
          </div>
        );
    }
  };

  if (compact) {
    return <div className="inline-flex items-center justify-center">{renderVisual()}</div>;
  }

  return (
    <div
      className="inline-flex items-center gap-3 py-2 px-1 select-none"
      role="status"
      aria-live="polite"
    >
      {renderVisual()}
      {label && (
        <span
          className="text-xs font-medium tracking-wide animate-pulse"
          style={{ color: 'var(--text-secondary)' }}
        >
          {label}
        </span>
      )}
    </div>
  );
};
