import { useState } from 'react';
import type React from 'react';
import { MessageSquare, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { ChatSession } from '../types/ahmedai';
import { AhmedAiLogo } from './AhmedAiLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onOpenAppearance: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onOpenAppearance,
}) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const visible = q
    ? sessions.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.messages.some((m) => m.content.toLowerCase().includes(q))
      )
    : sessions;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 start-0 z-40 w-72 flex flex-col border-e transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full lg:translate-x-0'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="h-14 px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <AhmedAiLogo size={24} wordmarkSize="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القائمة"
            className="p-1.5 rounded-lg lg:hidden"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderColor: 'var(--accent-primary)',
            }}
          >
            <Plus className="w-4 h-4" />
            <span>محادثة جديدة</span>
          </button>
        </div>
        <div className="px-3 pb-2 shrink-0">
          <div className="relative">
            <Search
              className="absolute start-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في المحادثات"
              className="w-full ps-9 pe-3 py-2 rounded-xl border text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-3 space-y-1">
          <div
            className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            المحادثات السابقة
          </div>
          {visible.length === 0 && (
            <p className="px-2 py-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              لا توجد نتائج
            </p>
          )}
          {visible.map((session) => {
            const isActive = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                className="group flex items-center justify-between rounded-xl border transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--bg-elevated)' : 'transparent',
                  borderColor: isActive ? 'var(--border-strong)' : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSession(session.id);
                    onClose();
                  }}
                  className="flex-1 flex items-center gap-2.5 py-2.5 px-3 text-start min-w-0"
                >
                  <MessageSquare
                    className="w-3.5 h-3.5 shrink-0"
                    style={{
                      color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  />
                  <span
                    className="text-xs font-medium truncate"
                    style={{
                      color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {session.title}
                  </span>
                </button>
                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteSession(session.id)}
                    aria-label="حذف المحادثة"
                    className="p-2 opacity-70 hover:opacity-100 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div
          className="p-3 border-t shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => {
              onOpenAppearance();
              onClose();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--logo-secondary)' }} />
              <span>الثيمات ومؤشرات التفكير</span>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};
