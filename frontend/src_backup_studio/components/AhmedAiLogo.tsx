import type React from 'react';

interface AhmedAiLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: 'sm' | 'md' | 'lg';
}

export const AhmedAiLogo: React.FC<AhmedAiLogoProps> = ({
  size = 28,
  showWordmark = true,
  wordmarkSize = 'md',
}) => {
  const textSizeClass =
    wordmarkSize === 'lg'
      ? 'text-2xl sm:text-3xl'
      : wordmarkSize === 'sm'
      ? 'text-base'
      : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none" dir="ltr">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <polygon
          points="20,3 35,12 35,28 20,37 5,28 5,12"
          stroke="var(--border-strong)"
          strokeWidth="1.25"
          fill="var(--bg-elevated)"
        />
        <polygon
          points="20,6 32,14 20,23 8,14"
          fill="var(--logo-primary)"
        />
        <polygon
          points="8,14 20,23 20,34 8,26"
          fill="var(--logo-secondary)"
          fillOpacity="0.82"
        />
        <polygon
          points="32,14 20,23 20,34 32,26"
          fill="var(--logo-primary)"
          fillOpacity="0.28"
        />
        <line
          x1="20"
          y1="23"
          x2="20"
          y2="34"
          stroke="var(--bg-primary)"
          strokeWidth="1.2"
        />
      </svg>

      {showWordmark && (
        <span className={`typ-monumental ${textSizeClass} tracking-tight`}>
          <span style={{ color: 'var(--text-primary)' }}>Ahmed</span>
          <span
            style={{ color: 'var(--logo-secondary)' }}
            className="font-extrabold"
          >
            AI
          </span>
        </span>
      )}
    </div>
  );
};
