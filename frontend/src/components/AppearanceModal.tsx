import type { FC } from 'react';
import { X } from 'lucide-react';
import { THEMES, THINKING_EFFECTS } from '../config/ahmedAiIdentity';
import type { TextDirection, ThemeId, ThinkingEffectId } from '../types/ahmedai';
import { ThinkingIndicator } from './ThinkingIndicator';

interface AppearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTheme: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  selectedThinking: ThinkingEffectId;
  onSelectThinking: (id: ThinkingEffectId) => void;
  direction: TextDirection;
  onToggleDirection: () => void;
}

const sectionTitle = 'text-[11px] font-semibold tracking-wider mb-2 px-1';

export const AppearanceModal: FC<AppearanceModalProps> = ({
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full sm:max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold">المظهر</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={sectionTitle} style={{ color: 'var(--text-muted)' }}>
          الثيم
        </div>
        <div className="grid grid-cols-3 gap-2 mb-5">
          {THEMES.map((t) => {
            const active = t.id === selectedTheme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTheme(t.id)}
                className="rounded-xl border p-2.5 text-xs font-semibold min-w-0"
                style={{
                  backgroundColor: t.vars['--bg-primary'],
                  borderColor: active ? t.vars['--accent-primary'] : t.vars['--border-strong'],
                  color: t.vars['--text-primary'],
                }}
              >
                <span
                  className="block h-1.5 rounded-full mb-2"
                  style={{ backgroundColor: t.vars['--accent-primary'] }}
                />
                <span className="block truncate">{t.name}</span>
              </button>
            );
          })}
        </div>

        <div className={sectionTitle} style={{ color: 'var(--text-muted)' }}>
          مؤشر التفكير
        </div>
        <div className="space-y-2 mb-5">
          {THINKING_EFFECTS.map((e) => {
            const active = e.id === selectedThinking;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onSelectThinking(e.id)}
                className="w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-start text-sm"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>{e.name}</span>
                <ThinkingIndicator effect={e.id} />
              </button>
            );
          })}
        </div>

        <div className={sectionTitle} style={{ color: 'var(--text-muted)' }}>
          اتجاه الواجهة
        </div>
        <button
          type="button"
          onClick={onToggleDirection}
          className="w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <span>{direction === 'rtl' ? 'من اليمين لليسار (RTL)' : 'من اليسار لليمين (LTR)'}</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {direction === 'rtl' ? 'LTR' : 'RTL'}
          </span>
        </button>
      </div>
    </div>
  );
};
