import type React from 'react';
import { Check, X } from 'lucide-react';
import { THEMES, THINKING_EFFECTS } from '../config/ahmedAiIdentity';
import type { TextDirection, ThemeId, ThinkingEffectId } from '../types/ahmedai';
import { ThinkingIndicator } from './ThinkingIndicator';

interface AppearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  selectedThinking: ThinkingEffectId;
  onSelectThinking: (effect: ThinkingEffectId) => void;
  direction: TextDirection;
  onToggleDirection: () => void;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-bold mb-2" style={{ color: 'var(--text-secondary)' }}>
    {children}
  </div>
);

export const AppearanceModal: React.FC<AppearanceModalProps> = ({
  isOpen,
  onClose,
  selectedTheme,
  onSelectTheme,
  selectedThinking,
  onSelectThinking,
  direction,
  onToggleDirection,
}) => {
  if (!isOpen) return null;

  const dirBtn = (value: TextDirection, label: string) => {
    const active = direction === value;
    return (
      <button
        type="button"
        onClick={() => {
          if (!active) onToggleDirection();
        }}
        className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors"
        style={{
          backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
          color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div
        className="w-full sm:max-w-md max-h-[52dvh] flex flex-col rounded-t-3xl border border-b-0"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
          boxShadow: '0 -16px 48px -12px rgba(0,0,0,0.55)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
          <h2 className="text-sm font-bold">المظهر</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-full"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4">
          <section>
            <SectionTitle>الثيم</SectionTitle>
            <div className="no-scrollbar flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
              {THEMES.map((theme) => {
                const active = selectedTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectTheme(theme.id)}
                    aria-pressed={active}
                    className="relative w-[76px] shrink-0 flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-colors"
                    style={{
                      backgroundColor: theme.vars['--bg-primary'],
                      borderColor: active ? theme.vars['--accent-primary'] : theme.vars['--border-strong'],
                      boxShadow: active ? `0 0 0 1px ${theme.vars['--accent-primary']}` : 'none',
                    }}
                  >
                    <span
                      className="w-8 h-8 rounded-full border flex items-center justify-center"
                      style={{
                        backgroundColor: theme.vars['--bg-surface'],
                        borderColor: theme.vars['--border-strong'],
                      }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: theme.vars['--accent-primary'] }}
                      />
                    </span>
                    <span
                      className="text-[10px] leading-tight text-center line-clamp-2 min-h-[24px]"
                      style={{ color: theme.vars['--text-primary'] }}
                    >
                      {theme.nameAr}
                    </span>
                    {active && (
                      <Check
                        className="absolute top-1 end-1 w-3 h-3"
                        style={{ color: theme.vars['--accent-primary'] }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle>مؤشر التفكير</SectionTitle>
            <div className="no-scrollbar flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
              {THINKING_EFFECTS.map((item) => {
                const active = selectedThinking === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectThinking(item.id)}
                    aria-pressed={active}
                    className="relative w-[92px] shrink-0 flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-primary)',
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    <span className="h-9 flex items-center justify-center">
                      <ThinkingIndicator effect={item.id} compact />
                    </span>
                    <span className="text-[10px] leading-tight text-center line-clamp-2 min-h-[24px]">
                      {item.nameAr}
                    </span>
                    {active && (
                      <Check
                        className="absolute top-1 end-1 w-3 h-3"
                        style={{ color: 'var(--accent-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <SectionTitle>الاتجاه</SectionTitle>
            <div
              className="flex gap-1 p-1 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-subtle)' }}
            >
              {dirBtn('rtl', 'العربية RTL')}
              {dirBtn('ltr', 'English LTR')}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
