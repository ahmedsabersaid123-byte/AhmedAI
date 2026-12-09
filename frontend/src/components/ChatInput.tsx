import { useEffect, useRef, useState, type ChangeEvent, type FC, type KeyboardEvent } from 'react';
import { ArrowUp, BrainCircuit, FileText, Image as ImageIcon, Plus, Square } from 'lucide-react';
import { AhmedLlama, isNativeApp } from '../services/nativeLlama';

interface ChatInputProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isGenerating: boolean;
  placeholder?: string;
  note?: string;
  showStartupHint?: boolean;
  hintKey?: string;
}

const MAX_FILE_BYTES = 100 * 1024;

export const ChatInput: FC<ChatInputProps> = ({
  onSend,
  onStop,
  isGenerating,
  placeholder = 'اكتب رسالتك هنا...',
  note,
  showStartupHint = false,
  hintKey = '',
}) => {
  const [value, setValue] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [modelBusy, setModelBusy] = useState(false);
  const [modelReady, setModelReady] = useState(!isNativeApp());
  const modelLoadStartedRef = useRef(false);
  const [fileNote, setFileNote] = useState('');
  const [startupHintVisible, setStartupHintVisible] = useState(showStartupHint);

  const startupHintTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isNativeApp()) return;
    let active = true;
    let timer: number | undefined;

    const refreshModelStatus = async () => {
      try {
        const status = await AhmedLlama.getStatus();
        if (!active) return;
        setModelReady(status.loaded);
        if (status.loaded) {
          modelLoadStartedRef.current = false;
          return;
        }
        if (!status.modelInstalled) return;
        if (!status.busy && !modelBusy && !modelLoadStartedRef.current) {
          modelLoadStartedRef.current = true;
          try {
            await AhmedLlama.loadModel({});
          } catch {
            modelLoadStartedRef.current = false;
          }
        }
      } catch {
        if (active) setModelReady(false);
      }
      if (active) timer = window.setTimeout(refreshModelStatus, 1200);
    };

    void refreshModelStatus();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [modelBusy]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    if (startupHintTimerRef.current !== null) window.clearTimeout(startupHintTimerRef.current);
    setStartupHintVisible(showStartupHint);
    if (!showStartupHint) return;
    startupHintTimerRef.current = window.setTimeout(() => {
      setStartupHintVisible(false);
      startupHintTimerRef.current = null;
    }, 3000);
    return () => {
      if (startupHintTimerRef.current !== null) window.clearTimeout(startupHintTimerRef.current);
      startupHintTimerRef.current = null;
    };
  }, [showStartupHint, hintKey]);

  useEffect(() => {
    if (!fileNote) return;
    const timeout = window.setTimeout(() => setFileNote(''), 4500);
    return () => window.clearTimeout(timeout);
  }, [fileNote]);

  const handleChooseModel = async () => {
    if (!isNativeApp() || modelBusy) return;
    setModelBusy(true);
    setModelMenuOpen(false);
    try {
      const status = await AhmedLlama.getStatus();
      if (status.loaded) {
        setModelReady(true);
        setFileNote('النموذج محمّل بالفعل وجاهز للاستخدام.');
        return;
      }
      if (status.modelInstalled) {
        setFileNote(status.busy ? 'النموذج قيد التحميل بالفعل...' : 'جاري تحميل النموذج الموجود...');
        if (!status.busy) {
          modelLoadStartedRef.current = true;
          await AhmedLlama.loadModel({});
          setModelReady(true);
          setFileNote('النموذج جاهز للاستخدام.');
        }
        return;
      }

      setFileNote('اختار ملف النموذج بصيغة GGUF...');
      const picked = await AhmedLlama.pickModelFile();
      const latestStatus = await AhmedLlama.getStatus();
      if (latestStatus.modelInstalled || latestStatus.loaded) {
        setModelReady(latestStatus.loaded);
        setFileNote('النموذج موجود بالفعل؛ لم يتم استيراده مرة ثانية.');
        return;
      }
      const imported = await AhmedLlama.importModel({ uri: picked.uri });
      setFileNote(`تم استيراد ${imported.name}، جاري تحميله...`);
      modelLoadStartedRef.current = true;
      await AhmedLlama.loadModel({});
      setModelReady(true);
      setFileNote('النموذج جاهز للاستخدام.');
      setStartupHintVisible(true);
      if (startupHintTimerRef.current !== null) window.clearTimeout(startupHintTimerRef.current);
      startupHintTimerRef.current = window.setTimeout(() => {
        setStartupHintVisible(false);
        startupHintTimerRef.current = null;
      }, 3000);
    } catch (error) {
      modelLoadStartedRef.current = false;
      const code = (error as { code?: string })?.code;
      if (code === 'CANCELLED') setFileNote('تم إلغاء اختيار النموذج.');
      else setFileNote(`تعذر تحميل النموذج: ${error instanceof Error ? error.message : 'خطأ غير معروف'}`);
      try {
        const status = await AhmedLlama.getStatus();
        setModelReady(status.loaded);
      } catch { setModelReady(false); }
    } finally {
      setModelBusy(false);
    }
  };

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed || isGenerating) return;
    onSend(trimmed);
    setValue('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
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

  const canSend = value.trim().length > 0 && modelReady && !modelBusy;
  const circle = 'w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-95';

  return (
    <div className="relative z-[1] shrink-0 px-3 sm:px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {(menuOpen || modelMenuOpen) && <div className="fixed inset-0 z-10" onClick={() => { setMenuOpen(false); setModelMenuOpen(false); }} />}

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
          onChange={(e) => { setValue(e.target.value); if (e.target.value) { setStartupHintVisible(false); if (startupHintTimerRef.current !== null) window.clearTimeout(startupHintTimerRef.current); startupHintTimerRef.current = null; } }}
          onKeyDown={handleKeyDown}
          enterKeyHint="enter"
          placeholder={placeholder}
          className="block w-full bg-transparent resize-none border-0 outline-none px-4 pt-3.5 pb-1 text-[15px] leading-relaxed max-h-[160px]"
          style={{ color: 'var(--text-primary)' }}
        />

        {startupHintVisible && (
          <p className="px-4 pb-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            أول رد بعد تحميل النموذج أو بداية محادثة جديدة ممكن ياخد وقت أطول. وقد يبطؤ الرد لو الجهاز ضعيف أو سخن؛ سيب له مساحة يبرد.
          </p>
        )}

        {fileNote && (
          <p className="px-4 text-xs" style={{ color: fileNote.startsWith('تعذر') || fileNote.startsWith('الملف أكبر') ? 'var(--status-error)' : 'var(--text-secondary)' }}>
            {fileNote}
          </p>
        )}

        <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1">
          <div className="relative">
            {isNativeApp() && (
              <div className="relative me-1">
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setModelMenuOpen((o) => !o); }}
                  aria-label="اختيار أو تحميل نموذج"
                  aria-expanded={modelMenuOpen}
                  disabled={modelBusy}
                  className={`${circle} border disabled:opacity-50`}
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  <BrainCircuit className="w-5 h-5" />
                </button>
                {modelMenuOpen && (
                  <div
                    className="absolute z-20 bottom-full mb-2 start-0 w-64 rounded-2xl border p-1.5 shadow-xl"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
                  >
                    <button
                      type="button"
                      onClick={handleChooseModel}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-start"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <FileText className="w-4 h-4" />
                      <span>اختيار نموذج من الملفات</span>
                    </button>
                    <a
                      href="https://huggingface.co/tensorblock/MBZUAI-Paris_Nile-Chat-4B-GGUF/resolve/a4bd02f22502805c53b7ff5ba14dffbfb8f8b564/Nile-Chat-4B-Q4_K_M.gguf"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setModelMenuOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <BrainCircuit className="w-4 h-4" />
                      <span>تحميل Nile-Chat-4B</span>
                    </a>
                  </div>
                )}
              </div>
            )}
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
