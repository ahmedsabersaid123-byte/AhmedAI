import { useEffect, useRef, useState, type ChangeEvent, type FC, type KeyboardEvent } from 'react';
import { ArrowUp, FileText, Image as ImageIcon, Mic, Plus, Square } from 'lucide-react';

interface ChatInputProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isGenerating: boolean;
  placeholder?: string;
  speechLang?: string;
  note?: string;
}

interface SpeechAlt {
  transcript: string;
}
interface SpeechRes {
  0: SpeechAlt;
  length: number;
  isFinal: boolean;
}
interface SpeechEv {
  results: ArrayLike<SpeechRes>;
}
interface SpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEv) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecCtor = new () => SpeechRec;

const getSpeechCtor = (): SpeechRecCtor | null => {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

const MAX_FILE_BYTES = 100 * 1024;

export const ChatInput: FC<ChatInputProps> = ({
  onSend,
  onStop,
  isGenerating,
  placeholder = 'اكتب رسالتك هنا...',
  speechLang = 'ar-EG',
  note,
}) => {
  const [value, setValue] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [micSupported] = useState(() => getSpeechCtor() !== null);
  const [fileNote, setFileNote] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const baseRef = useRef('');

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed || isGenerating) return;
    recRef.current?.stop();
    onSend(trimmed);
    setValue('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = true;
    baseRef.current = value;
    rec.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      setValue((baseRef.current ? baseRef.current + ' ' : '') + text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setMenuOpen(false);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileNote('الملف أكبر من 100 كيلوبايت');
      return;
    }
    setFileNote('');
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setValue((prev) => `${prev ? prev + '\n\n' : ''}${file.name}\n\`\`\`\n${text}\n\`\`\``);
      textareaRef.current?.focus();
    };
    reader.readAsText(file);
  };

  const canSend = value.trim().length > 0;
  const circle = 'w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-95';

  return (
    <div className="relative z-[1] shrink-0 px-3 sm:px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {menuOpen && <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />}

      <div
        className="relative max-w-3xl mx-auto rounded-[26px] border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: '0 10px 30px -14px var(--accent-glow)',
        }}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          enterKeyHint="enter"
          placeholder={placeholder}
          className="block w-full bg-transparent resize-none border-0 outline-none px-4 pt-3.5 pb-1 text-[15px] leading-relaxed max-h-[160px]"
          style={{ color: 'var(--text-primary)' }}
        />

        {fileNote && (
          <p className="px-4 text-xs" style={{ color: 'var(--status-error)' }}>
            {fileNote}
          </p>
        )}

        <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="إضافة"
              aria-expanded={menuOpen}
              className={`${circle} border`}
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            >
              <Plus className="w-5 h-5" />
            </button>

            {menuOpen && (
              <div
                className="absolute z-20 bottom-full mb-2 start-0 w-56 rounded-2xl border p-1.5 shadow-xl"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-start"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FileText className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                  <span>إرفاق ملف نصي أو كود</span>
                </button>
                <div
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm opacity-50"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <ImageIcon className="w-4 h-4" />
                  <span className="flex-1">صورة</span>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>قريبًا</span>
                </div>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept=".txt,.md,.json,.csv,.ts,.tsx,.js,.jsx,.py,.html,.css,.java,.c,.cpp,.sh"
              onChange={handleFile}
            />
          </div>

          <div className="flex items-center gap-1.5">
            {micSupported && (
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'إيقاف التسجيل' : 'التحدث'}
                aria-pressed={listening}
                className={`${circle} ${listening ? 'mic-live' : ''}`}
                style={{
                  backgroundColor: listening ? 'var(--accent-primary)' : 'transparent',
                  color: listening ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                <Mic className="w-5 h-5" />
              </button>
            )}

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="إيقاف التوليد"
                className={`${circle} border`}
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSend}
                aria-label="إرسال"
                className={`${circle} disabled:opacity-30`}
                style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-contrast)' }}
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {note && (
        <p className="text-center text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
          {note}
        </p>
      )}
    </div>
  );
};
