import type { ChatMessage } from '../types/ahmedai';

export interface StreamHandlers {
  onThinkingDone: () => void;
  onChunk: (partialText: string) => void;
  onComplete: (finalText: string) => void;
  onError: (errorMessage: string) => void;
}

export async function streamAssistantReply(
  _history: ChatMessage[],
  _userPrompt: string,
  signal: AbortSignal,
  handlers: StreamHandlers
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 1100);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

  if (signal.aborted) return;
  handlers.onThinkingDone();

  const demoResponse = `أهلاً بك في **AhmedAI** بالهوية الجديدة (**UI-05 Graphite Silver**).

تم تفعيل جميع اختياراتك بنجاح:
- الشعار المعماري المجرد **LOG-01** مع الخط العريض **TYP-08**.
- مؤشر التفكير السائل **THK-02** مع إمكانية التبديل بين **6 مؤشرات متحركة**.
- حركة تدفق النص بوضوح تدريجي **STR-07** مع **6 ثيمات** قابلة للتخصيص.

\`\`\`typescript
// اربط هذا الجزء بـ API مشروعك في src/services/aiAdapter.ts
const response = await fetch('/api/chat', {
  method: 'POST',
  body: JSON.stringify({ messages: history, prompt: userPrompt }),
  signal,
});
\`\`\``;

  const words = demoResponse.split(' ');
  let accumulated = '';

  for (let i = 0; i < words.length; i++) {
    if (signal.aborted) return;
    accumulated += (i === 0 ? '' : ' ') + words[i];
    handlers.onChunk(accumulated);

    await new Promise<void>((resolve, reject) => {
      const step = setTimeout(resolve, 32);
      signal.addEventListener('abort', () => {
        clearTimeout(step);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  }

  if (!signal.aborted) {
    handlers.onComplete(accumulated);
  }
}
