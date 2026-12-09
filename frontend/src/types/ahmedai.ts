export type ThemeId = 'graphite' | 'midnight' | 'forest';
export type ThinkingEffectId = 'cursor' | 'dots' | 'pulse';
export type TextDirection = 'rtl' | 'ltr';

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
