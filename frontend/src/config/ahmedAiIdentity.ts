import type { ThemeId, ThinkingEffectId } from '../types/ahmedai';

export const IDENTITY_SPEC = {
  name: 'Pyramids AI',
  defaultTheme: 'graphite' as ThemeId,
  defaultThinking: 'dots' as ThinkingEffectId,
};

export interface ThemeDef {
  id: ThemeId;
  name: string;
  vars: Record<string, string>;
}

// "graphite" = القيم المقاسة من لقطات التصميم الأصلي.
export const THEMES: ThemeDef[] = [
  {
    id: 'graphite',
    name: 'جرافيت',
    vars: {
      '--bg-primary': '#08080c',
      '--bg-surface': '#101018',
      '--bg-elevated': '#181820',
      '--border-subtle': '#232630',
      '--border-strong': '#363948',
      '--text-primary': '#f4f4f8',
      '--text-secondary': '#a4a8b4',
      '--text-muted': '#6c707c',
      '--accent-primary': '#e2e6ec',
      '--accent-contrast': '#08080c',
      '--accent-glow': 'rgba(226, 230, 236, 0.16)',
      '--logo-secondary': '#94a0b8',
      '--glow-color': 'rgba(226, 230, 236, 0.13)',
      '--status-error': '#e5646e',
    },
  },
  {
    id: 'midnight',
    name: 'منتصف الليل',
    vars: {
      '--bg-primary': '#070b14',
      '--bg-surface': '#0e1524',
      '--bg-elevated': '#151e32',
      '--border-subtle': '#1e2a44',
      '--border-strong': '#2f3f64',
      '--text-primary': '#eef2fb',
      '--text-secondary': '#a3b0cc',
      '--text-muted': '#6b7899',
      '--accent-primary': '#8fb4ff',
      '--accent-contrast': '#070b14',
      '--accent-glow': 'rgba(143, 180, 255, 0.2)',
      '--logo-secondary': '#8fb4ff',
      '--glow-color': 'rgba(143, 180, 255, 0.12)',
      '--status-error': '#e5646e',
    },
  },
  {
    id: 'forest',
    name: 'غابة',
    vars: {
      '--bg-primary': '#080c0a',
      '--bg-surface': '#101814',
      '--bg-elevated': '#18231d',
      '--border-subtle': '#223229',
      '--border-strong': '#33493b',
      '--text-primary': '#f0f6f2',
      '--text-secondary': '#a3b5aa',
      '--text-muted': '#6b7d72',
      '--accent-primary': '#9bd8b0',
      '--accent-contrast': '#08100b',
      '--accent-glow': 'rgba(155, 216, 176, 0.2)',
      '--logo-secondary': '#9bd8b0',
      '--glow-color': 'rgba(155, 216, 176, 0.11)',
      '--status-error': '#e5646e',
    },
  },
];

export const THINKING_EFFECTS: { id: ThinkingEffectId; name: string }[] = [
  { id: 'cursor', name: 'مؤشر' },
  { id: 'dots', name: 'نقاط' },
  { id: 'pulse', name: 'نبض' },
];
