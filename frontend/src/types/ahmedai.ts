export type ThemeId =
  | 'thm-01'
  | 'thm-02'
  | 'thm-03'
  | 'thm-04'
  | 'thm-05'
  | 'thm-06'
  | 'thm-07'
  | 'thm-08'
  | 'thm-09'
  | 'thm-12';

export type ThinkingEffectId = 'thk-01' | 'thk-02' | 'thk-08' | 'thk-12';

export type TextDirection = 'rtl' | 'ltr';

export interface ThemeConfig {
  id: ThemeId;
  code: string;
  nameAr: string;
  nameEn: string;
  isLight?: boolean;
  vars: {
    '--bg-primary': string;
    '--bg-surface': string;
    '--bg-elevated': string;
    '--bg-user-bubble': string;
    '--border-subtle': string;
    '--border-strong': string;
    '--text-primary': string;
    '--text-secondary': string;
    '--text-muted': string;
    '--accent-primary': string;
    '--accent-contrast': string;
    '--accent-glow': string;
    '--thinking-color': string;
    '--logo-primary': string;
    '--logo-secondary': string;
    '--status-ready': string;
    '--status-error': string;
  };
}

export interface ThinkingConfig {
  id: ThinkingEffectId;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  isError?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}
