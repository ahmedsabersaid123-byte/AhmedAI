import { useEffect, useState, type FC } from 'react';
import { Check, Copy, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { AhmedVoice } from '../services/ahmedVoice';
import { isNativeApp } from '../services/nativeLlama';

interface MessageActionsProps {
  content: string;
  onRetry?: () => void;
}

export const MessageActions: FC<MessageActionsProps> = ({ content, onRetry }) => {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    let handle: { remove: () => Promise<void> } | undefined;
    void AhmedVoice.addListener('ttsStatus', (event) => {
      setSpeaking(event.state === 'speaking');
    }).then((listener) => { handle = listener; }).catch(() => undefined);
    return () => { void handle?.remove().catch(() => undefined); };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard may be blocked on some webviews
    }
  };

  const handleSpeak = async () => {
    setVoiceError('');
    if (speaking) {
      await AhmedVoice.stopSpeaking().catch(() => undefined);
      setSpeaking(false);
      return;
    }
    try {
      await AhmedVoice.speak({ text: content });
      setSpeaking(true);
    } catch (error) {
      setVoiceError(error instanceof Error ? error.message : 'الصوت العربي المحلي غير متاح.');
    }
  };

  const btn = 'p-2 rounded-lg transition-colors hover:opacity-80';

  return (
    <div className="flex items-center gap-0.5 mt-1 -ms-2" style={{ color: 'var(--text-muted)' }}>
      <button type="button" onClick={handleCopy} aria-label="نسخ الرد" className={btn}>
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </button>
      {isNativeApp() && (
        <button
          type="button"
          onClick={() => void handleSpeak()}
          aria-label={speaking ? 'إيقاف قراءة الرد' : 'قراءة الرد بصوت'}
          title={voiceError || (speaking ? 'إيقاف القراءة' : 'قراءة الرد بصوت عربي محلي')}
          className={btn}
        >
          {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry} aria-label="إعادة المحاولة" className={btn}>
          <RotateCw className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
