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

  const demoResponse = `النموذج غير متصل بالواجهة بعد، وهذه رسالة تجريبية مؤقتة وليست ردًا حقيقيًا.

عند ربط النموذج، استبدل هذا الجزء في \`src/services/aiAdapter.ts\`:

\`\`\`typescript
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
