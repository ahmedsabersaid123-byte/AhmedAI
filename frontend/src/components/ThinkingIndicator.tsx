import type React from 'react';
import type { ThinkingEffectId } from '../types/ahmedai';

interface ThinkingIndicatorProps {
  effect: ThinkingEffectId;
  label?: string;
  compact?: boolean;
}

const PARTICLES: [number, number, number, number, number][] = [
  [4, 16, 6, -10, 2.1],
  [12, 4, -5, 12, 2.6],
  [22, 22, 8, -12, 1.8],
  [26, 10, -8, 8, 2.3],
  [16, 14, 10, 6, 2],
  [8, 24, -6, -8, 2.8],
];

export const ThinkingIndicator: React.FC<ThinkingIndicatorProps> = ({
  effect,
  label,
  compact = false,
}) => {
  const renderVisual = () => {
    switch (effect) {
      case 'thk-01':
        return <div className="thk-luminous-orb" aria-hidden="true" />;

      case 'thk-02':
        return <div className="thk-liquid-orb" aria-hidden="true" />;

      case 'thk-08':
        return (
          <div className="thk-particles" aria-hidden="true">
            {PARTICLES.map(([l, t, x, y, d], i) => (
              <span
                key={i}
                style={{ left: l, top: t, '--x': `${x}px`, '--y': `${y}px`, '--d': `${d}s` } as React.CSSProperties}
              />
            ))}
          </div>
        );

      case 'thk-12':
        return (
          <div className="thk-dots" aria-hidden="true">
            <i />
            <i style={{ animationDelay: '0.15s' }} />
            <i style={{ animationDelay: '0.3s' }} />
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
