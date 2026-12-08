import type React from 'react';
import { Check, Globe, Palette, Sparkles, X } from 'lucide-react';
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-4 py-3.5 border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-base font-bold">تخصيص المظهر والتأثيرات</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              اختر نظام الألوان وشكل مؤشر التفكير المفضل لديك
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl border transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-6">
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              <Palette className="w-3.5 h-3.5" />
              <span>نظام الألوان والثيم</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {THEMES.map((theme) => {
                const active = selectedTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectTheme(theme.id)}
                    className="flex items-center justify-between p-3 rounded-xl border text-start transition-all"
                    style={{
                      backgroundColor: theme.vars['--bg-primary'],
                      borderColor: active ? theme.vars['--accent-primary'] : theme.vars['--border-subtle'],
                      boxShadow: active ? `0 0 0 1px ${theme.vars['--accent-primary']}` : 'none',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border"
                          style={{
                            backgroundColor: theme.vars['--accent-primary'],
                            borderColor: theme.vars['--border-strong'],
                          }}
                        />
                        <span
                          className="text-xs font-bold truncate"
                          style={{ color: theme.vars['--text-primary'] }}
                        >
                          {theme.nameAr}
                        </span>
                      </div>
                      <span
                        className="block text-[10px] font-mono mt-1"
                        style={{ color: theme.vars['--text-secondary'] }}
                      >
                        {theme.code} · {theme.nameEn}
                      </span>
                    </div>
                    {active && (
                      <Check
                        className="w-4 h-4 shrink-0 ms-1"
                        style={{ color: theme.vars['--accent-primary'] }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>مؤشر التفكير المتحرك</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {THINKING_EFFECTS.map((item) => {
                const active = selectedThinking === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectThinking(item.id)}
                    className="flex items-center gap-3 p-3 rounded-xl border text-start transition-all"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'var(--bg-primary)',
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <ThinkingIndicator effect={item.id} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{item.nameAr}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />}
                      </div>
                      <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.descriptionAr}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="pt-1">
            <button
              type="button"
              onClick={onToggleDirection}
              className="w-full flex items-center justify-between p-3 rounded-xl border transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                <span className="text-xs font-semibold">اتجاه الواجهة (RTL / LTR)</span>
              </div>
              <span
                className="text-xs font-mono font-bold px-2.5 py-1 rounded-md border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {direction.toUpperCase()}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
