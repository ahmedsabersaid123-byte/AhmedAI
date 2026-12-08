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
    wordmarkSize === 'lg' ? 'text-2xl sm:text-3xl' : wordmarkSize === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none" dir="ltr">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
        style={{ color: 'var(--logo-primary)' }}
      >
        <path
          d="M10 10h28v22H28l-6 7v-7H10z"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M24 16l5 5-5 5-5-5z" fill="var(--logo-secondary)" />
      </svg>

      {showWordmark && (
        <span className={`typ-tech ${textSizeClass} tracking-tight`}>
          <span style={{ color: 'var(--text-primary)' }}>Ahmed</span>
          <span style={{ color: 'var(--logo-secondary)' }}>AI</span>
          <span className="typ-cursor" style={{ color: 'var(--logo-secondary)' }} aria-hidden="true">_</span>
        </span>
      )}
    </div>
  );
};
