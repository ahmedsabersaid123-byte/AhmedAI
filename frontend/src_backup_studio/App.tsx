import { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus, SlidersHorizontal } from 'lucide-react';
import './styles/ahmedai.css';
import { IDENTITY_SPEC, THEMES } from './config/ahmedAiIdentity';
import type {
  ChatMessage,
  ChatSession,
  TextDirection,
  ThemeId,
  ThinkingEffectId,
} from './types/ahmedai';
import { AhmedAiLogo } from './components/AhmedAiLogo';
import { ThinkingIndicator } from './components/ThinkingIndicator';
import { StreamingText } from './components/StreamingText';
import { AppearanceModal } from './components/AppearanceModal';
import { Sidebar } from './components/Sidebar';
import { ChatInput } from './components/ChatInput';
import { streamAssistantReply } from './services/aiAdapter';

const STORAGE_KEYS = {
  theme: 'ahmedai_theme_id',
  thinking: 'ahmedai_thinking_id',
  direction: 'ahmedai_dir',
};

const STARTER_PROMPTS = [
  'لخّص لي فكرة معقدة في 5 نقاط مركزة',
  'اكتب كود TypeScript نظيف لإدارة الحالة',
  'ساعدني في تخطيط جدول مذاكرة أسبوعي',
  'اقترح بنية قاعدة بيانات لمشروع ناشئ',
];

function createEmptySession(): ChatSession {
  return {
    id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'محادثة جديدة',
    updatedAt: Date.now(),
    messages: [],
  };
}

export function App() {
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme) as ThemeId | null;
    return THEMES.some((t) => t.id === saved) ? saved! : IDENTITY_SPEC.defaultTheme;
  });

  const [thinkingId, setThinkingId] = useState<ThinkingEffectId>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.thinking) as ThinkingEffectId | null;
    return saved || IDENTITY_SPEC.defaultThinking;
  });

  const [direction, setDirection] = useState<TextDirection>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.direction) as TextDirection | null;
    return saved === 'ltr' ? 'ltr' : 'rtl';
  });

  const [sessions, setSessions] = useState<ChatSession[]>(() => [createEmptySession()]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0].id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeTheme = useMemo(
    () => THEMES.find((t) => t.id === themeId) || THEMES[0],
    [themeId]
  );

  useEffect(() => {
    const root = document.documentElement;
    Object.entries(activeTheme.vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
    localStorage.setItem(STORAGE_KEYS.theme, themeId);
  }, [activeTheme, themeId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.thinking, thinkingId);
  }, [thinkingId]);

  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = direction === 'rtl' ? 'ar' : 'en';
    localStorage.setItem(STORAGE_KEYS.direction, direction);
  }, [direction]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isThinking]);
  const handleStopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsThinking(false);
    setIsGenerating(false);

    setSessions((prev) =>
      prev.map((session) => {
        if (session.id !== activeSession.id) return session;
        return {
          ...session,
          messages: session.messages.map((m) =>
            m.isStreaming ? { ...m, isStreaming: false } : m
          ),
        };
      })
    );
  };

  const handleNewChat = () => {
    if (isGenerating) handleStopGeneration();
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== id);
      if (filtered.length === 0) {
        const fresh = createEmptySession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleSendMessage = async (text: string) => {
    if (isGenerating) return;

    const currentSessionId = activeSession.id;
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    };

    const updatedHistory = [...activeSession.messages, userMsg];

    setSessions((prev) =>
      prev.map((session) => {
        if (session.id !== currentSessionId) return session;
        const isFirstMessage = session.messages.length === 0;
        return {
          ...session,
          title: isFirstMessage ? text.slice(0, 34) : session.title,
          updatedAt: Date.now(),
          messages: [...updatedHistory, assistantPlaceholder],
        };
      })
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsGenerating(true);
    setIsThinking(true);

    try {
      await streamAssistantReply(updatedHistory, text, controller.signal, {
        onThinkingDone: () => {
          setIsThinking(false);
        },
        onChunk: (partialText) => {
          setSessions((prev) =>
            prev.map((session) => {
              if (session.id !== currentSessionId) return session;
              return {
                ...session,
                messages: session.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: partialText } : m
                ),
              };
            })
          );
        },
        onComplete: (finalText) => {
          setIsThinking(false);
          setIsGenerating(false);
          setSessions((prev) =>
            prev.map((session) => {
              if (session.id !== currentSessionId) return session;
              return {
                ...session,
                messages: session.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: finalText, isStreaming: false }
                    : m
                ),
              };
            })
          );
        },
        onError: (errMsg) => {
          setIsThinking(false);
          setIsGenerating(false);
          setSessions((prev) =>
            prev.map((session) => {
              if (session.id !== currentSessionId) return session;
              return {
                ...session,
                messages: session.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: errMsg, isStreaming: false, isError: true }
                    : m
                ),
              };
            })
          );
        },
      });
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setIsThinking(false);
        setIsGenerating(false);
      }
    }
  };
  const hasMessages = activeSession.messages.length > 0;

  return (
    <div
      dir={direction}
      className="flex h-[100dvh] w-full overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-primary)',
      }}
    >
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        sessions={sessions}
        activeSessionId={activeSession.id}
        onSelectSession={setActiveSessionId}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onOpenAppearance={() => setAppearanceOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full">
        <header
          className="h-14 px-3 sm:px-5 flex items-center justify-between border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-primary)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة"
              className="p-2 rounded-xl border lg:hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Menu className="w-4 h-4" />
            </button>
            <AhmedAiLogo size={26} wordmarkSize="md" />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAppearanceOpen(true)}
              aria-label="تخصيص المظهر ومؤشر التفكير"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--logo-secondary)' }} />
              <span className="hidden sm:inline">المظهر والتأثيرات</span>
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              aria-label="محادثة جديدة"
              className="p-2 rounded-xl border transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-3 sm:px-6">
          {!hasMessages ? (
            <div className="h-full max-w-2xl mx-auto flex flex-col items-center justify-center text-center py-8 px-2">
              <div
                className="p-4 rounded-2xl border mb-5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  boxShadow: '0 12px 32px -12px var(--accent-glow)',
                }}
              >
                <AhmedAiLogo size={48} showWordmark={false} />
              </div>

              <h1 className="typ-monumental text-3xl sm:text-4xl mb-2" dir="ltr">
                <span>Ahmed</span>
                <span style={{ color: 'var(--logo-secondary)' }}>AI</span>
              </h1>

              <p
                className="text-sm max-w-md mb-8 leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                مساعدك الذكي للتحليل والبرمجة وصياغة الأفكار بدقة وسرعة.
              </p>

              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(prompt)}
                    className="p-3.5 rounded-xl border text-start text-xs sm:text-sm font-medium transition-all hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-5 space-y-5">
              {activeSession.messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div
                        className="max-w-[85%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl rounded-ee-sm border text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words"
                        style={{
                          backgroundColor: 'var(--bg-user-bubble)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                const showThinkingHere = msg.isStreaming && isThinking && !msg.content;

                return (
                  <div key={msg.id} className="w-full">
                    {showThinkingHere ? (
                      <ThinkingIndicator
                        effect={thinkingId}
                        label={direction === 'rtl' ? 'يفكر...' : 'Thinking...'}
                      />
                    ) : (
                      <StreamingText
                        content={msg.content}
                        isStreaming={msg.isStreaming}
                      />
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        <ChatInput
          onSend={handleSendMessage}
          onStop={handleStopGeneration}
          isGenerating={isGenerating}
          placeholder={direction === 'rtl' ? 'اكتب رسالتك إلى AhmedAI...' : 'Message AhmedAI...'}
        />
      </div>

      <AppearanceModal
        isOpen={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
        selectedTheme={themeId}
        onSelectTheme={setThemeId}
        selectedThinking={thinkingId}
        onSelectThinking={setThinkingId}
        direction={direction}
        onToggleDirection={() => setDirection((d) => (d === 'rtl' ? 'ltr' : 'rtl'))}
      />
    </div>
  );
}

export default App;
