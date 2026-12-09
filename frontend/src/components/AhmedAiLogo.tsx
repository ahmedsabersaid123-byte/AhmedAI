import type { FC } from 'react';

interface AhmedAiLogoProps {
  size?: number;
  wordmarkSize?: 'sm' | 'md';
  showCursor?: boolean;
}

export const AhmedAiLogo: FC<AhmedAiLogoProps> = ({
  size = 24,
  wordmarkSize = 'md',
  showCursor = true,
}) => {
  const fontSize = wordmarkSize === 'md' ? 18 : 16;
  return (
    <div className="flex items-center gap-3 select-none" dir="ltr">
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--text-primary)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-7.2L8 20.5v-4H5A1.5 1.5 0 0 1 3.5 15V5A1.5 1.5 0 0 1 5 3.5z" />
        <path d="M12 7l1.6 2.4L12 11.8 10.4 9.4z" fill="var(--text-primary)" stroke="none" />
      </svg>
      <span className="logo-word" style={{ fontSize, color: 'var(--text-primary)' }}>
        Pyramids<span style={{ color: 'var(--logo-secondary)' }}> AI</span>
        {showCursor && (
          <span className="blink" style={{ color: 'var(--logo-secondary)' }}>
            _
          </span>
        )}
      </span>
    </div>
  );
};
