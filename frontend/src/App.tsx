import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Menu, Plus, SlidersHorizontal } from 'lucide-react';
import './styles/ahmedai.css';
import { IDENTITY_SPEC, THEMES, THINKING_EFFECTS } from './config/ahmedAiIdentity';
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
import { MessageActions } from './components/MessageActions';
import { streamAssistantReply } from './services/aiAdapter';
import { AhmedLlama, isNativeApp } from './services/nativeLlama';
import { AhmedVoice } from './services/ahmedVoice';

const STORAGE_KEYS = {
  theme: 'ahmedai_theme_id',
  thinking: 'ahmedai_thinking_id',
  direction: 'ahmedai_dir',
  sessions: 'ahmedai_sessions',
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

function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessions);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      const valid = (parsed as ChatSession[]).filter(
        (x) => x && typeof x.id === 'string' && Array.isArray(x.messages)
      );
      if (valid.length > 0) {
        return valid.map((x) => ({
          ...x,
          messages: x.messages.map((m) => ({ ...m, isStreaming: false })),
        }));
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return [createEmptySession()];
}

export function App() {
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme) as ThemeId | null;
    return THEMES.some((t) => t.id === saved) ? saved! : IDENTITY_SPEC.defaultTheme;
  });

  const [thinkingId, setThinkingId] = useState<ThinkingEffectId>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.thinking) as ThinkingEffectId | null;
    if (saved === 'cursor') return 'dots';
    return THINKING_EFFECTS.some((t) => t.id === saved) ? saved! : IDENTITY_SPEC.defaultThinking;
  });

  const [direction, setDirection] = useState<TextDirection>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.direction) as TextDirection | null;
    return saved === 'ltr' ? 'ltr' : 'rtl';
  });

  const [sessions, setSessions] = useState<ChatSession[]>(loadSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0].id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const generationTargetRef = useRef<{ sessionId: string; messageId: string } | null>(null);
  const scrollRef = useRef<HTMLElement | null>(null);
  const stickRef = useRef(true);
  const [showJump, setShowJump] = useState(false);

  // Load an already-imported model while the user is opening the app,
  // so the first message does not pay the full model-loading cost.
  useEffect(() => {
    if (!isNativeApp()) return;
    void (async () => {
      try {
        const status = await AhmedLlama.getStatus();
        if (status.modelInstalled && !status.loaded) await AhmedLlama.loadModel({});
      } catch {
        // Model loading errors are shown when the user next sends a message.
      }
    })();
  }, []);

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
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTo({ top: el.scrollHeight });
  }, [activeSession.messages, isThinking]);

  useEffect(() => {
    if (isGenerating) return;
    try {
      localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions.slice(0, 50)));
    } catch {
      // storage may be full or blocked
    }
  }, [sessions, isGenerating]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickRef.current = distance < 120;
    setShowJump(distance > 240);
  };

  const jumpToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const handleStopGeneration = () => {
    const target = generationTargetRef.current;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    generationTargetRef.current = null;
    setIsThinking(false);
    setIsGenerating(false);
    if (!target) return;
    setSessions((prev) => prev.map((session) => session.id !== target.sessionId ? session : {
      ...session,
      messages: session.messages.map((m) => m.id === target.messageId ? { ...m, isStreaming: false } : m),
    }));
  };

  const handleNewChat = () => {
    if (!isGenerating && activeSession.messages.length === 0) return;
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

  const startReply = async (sessionId: string, history: ChatMessage[], prompt: string, speakResponse = false) => {
    const assistantMsgId = `msg_${Date.now()}_a`;
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    };

    stickRef.current = true;
    setSessions((prev) =>
      prev.map((session) =>
        session.id !== sessionId
          ? session
          : { ...session, updatedAt: Date.now(), messages: [...history, placeholder] }
      )
    );

    const patch = (fn: (m: ChatMessage) => ChatMessage) =>
      setSessions((prev) =>
        prev.map((session) =>
          session.id !== sessionId
            ? session
            : {
                ...session,
                messages: session.messages.map((m) => (m.id === assistantMsgId ? fn(m) : m)),
              }
        )
      );

    const controller = new AbortController();
    abortControllerRef.current = controller;
    generationTargetRef.current = { sessionId, messageId: assistantMsgId };
    const finishGeneration = () => {
      if (generationTargetRef.current?.messageId !== assistantMsgId) return;
      generationTargetRef.current = null;
      abortControllerRef.current = null;
      setIsThinking(false);
      setIsGenerating(false);
    };
    setIsGenerating(true);
    setIsThinking(true);

    try {
      await streamAssistantReply(history, prompt, controller.signal, {
        onThinkingDone: () => { if (generationTargetRef.current?.messageId === assistantMsgId) setIsThinking(false); },
        onChunk: (partialText) => patch((m) => ({ ...m, content: partialText })),
        onComplete: (finalText) => {
          finishGeneration();
          patch((m) => ({ ...m, content: finalText, isStreaming: false }));
          if (speakResponse && isNativeApp()) {
            void AhmedVoice.speak({ text: finalText }).catch((error) => {
              console.warn('AhmedAI offline Arabic TTS unavailable:', error);
            });
          }
        },
        onError: (errMsg) => {
          finishGeneration();
          patch((m) => ({ ...m, content: errMsg, isStreaming: false, isError: true }));
        },
      });
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== 'AbortError') finishGeneration();
    }
  };

  const handleSendMessage = async (text: string, fromVoice = false) => {
    if (isGenerating) return;

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };
    const history = [...activeSession.messages, userMsg];

    setSessions((prev) =>
      prev.map((session) =>
        session.id !== activeSession.id
          ? session
          : {
              ...session,
              title: session.messages.length === 0 ? text.slice(0, 34) : session.title,
            }
      )
    );

    await startReply(activeSession.id, history, text, fromVoice);
  };

  const handleRegenerate = async () => {
    if (isGenerating) return;
    const msgs = activeSession.messages;
    let lastUser = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUser = i;
        break;
      }
    }
    if (lastUser < 0) return;
    await startReply(activeSession.id, msgs.slice(0, lastUser + 1), msgs[lastUser].content);
  };

  const lastAssistantId = [...activeSession.messages].reverse().find((m) => m.role === 'assistant')?.id;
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

      <div className="cine-glow flex-1 flex flex-col min-w-0 h-full">
        <header className="relative z-[1] h-[5.25rem] sm:h-14 pt-7 sm:pt-0 px-3 sm:px-5 grid grid-cols-[1fr_auto_1fr] items-center shrink-0">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة"
              className="p-2 rounded-xl lg:hidden"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          <AhmedAiLogo size={24} wordmarkSize="md" />

          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setAppearanceOpen(true)}
              aria-label="تخصيص المظهر ومؤشر التفكير"
              className="p-2 rounded-xl"
              style={{ color: 'var(--text-secondary)' }}
            >
              <SlidersHorizontal className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              aria-label="محادثة جديدة"
              className="p-2 rounded-xl"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="relative z-[1] flex-1 min-h-0">
        <main
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto px-4 sm:px-6"
        >
          {!hasMessages ? (
            <div className="h-full max-w-2xl mx-auto flex flex-col justify-center text-start py-8">
              <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.2] mb-3">
                اسأل.
                <br />
                اكتب.
                <br />
                <span style={{ color: 'var(--logo-secondary)' }}>ابنِ.</span>
              </h1>
              <p className="text-sm max-w-md mb-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                مساعدك الذكي للتحليل والبرمجة وصياغة الأفكار بدقة وسرعة.
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTER_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(prompt)}
                    className="px-3 py-1.5 rounded-full border text-start text-[13px] transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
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
                    <div
                      key={msg.id}
                      className="max-w-[88%] border-s-2 ps-3 text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words"
                      style={{ borderColor: 'var(--accent-primary)', color: 'var(--text-primary)' }}
                    >
                      {msg.content}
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
                      <>
                        <div
                          className={msg.isError ? 'border-s-2 ps-3' : ''}
                          style={msg.isError ? { borderColor: 'var(--status-error)' } : undefined}
                        >
                          <StreamingText content={msg.content} isStreaming={msg.isStreaming} />
                        </div>
                        {!msg.isStreaming && msg.content && (
                          <MessageActions
                            content={msg.content}
                            onRetry={msg.id === lastAssistantId && !isGenerating ? handleRegenerate : undefined}
                          />
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
        {showJump && (
          <button
            type="button"
            onClick={jumpToBottom}
            aria-label="الانتقال لآخر الرسائل"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full border flex items-center justify-center shadow-lg"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        )}
        </div>

        <ChatInput
          onSend={handleSendMessage}
          onStop={handleStopGeneration}
          isGenerating={isGenerating}
          speechLang={direction === 'rtl' ? 'ar-EG' : 'en-US'}
          note={direction === 'rtl' ? 'قد يخطئ AhmedAI. تحقّق من المعلومات المهمة.' : 'AhmedAI can make mistakes. Verify important info.'}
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
