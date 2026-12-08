import type { ChatMessage } from '../types/ahmedai';

export interface StreamHandlers {
  onThinkingDone: () => void;
  onChunk: (partialText: string) => void;
  onComplete: (finalText: string) => void;
  onError: (errorMessage: string) => void;
}

const SYSTEM_PROMPT = `
أنت AhmedAI، مساعد ذكاء اصطناعي عام.
تحدث باللغة التي يستخدمها المستخدم، وافهم اللهجة المصرية والعربية.
كن ودودًا واحترافيًا وواضحًا.
ساعد في البرمجة والدراسة والبحث والكتابة والأسئلة العامة.
لا تخترع معلومات، وإذا لم تعرف شيئًا فقل ذلك بوضوح.
لا تدّعِ امتلاك قدرات أو ذاكرة غير مفعّلة.
`;

export async function streamAssistantReply(
  history: ChatMessage[],
  _userPrompt: string,
  signal: AbortSignal,
  handlers: StreamHandlers
): Promise<void> {
  let accumulated = '';
  let thinkingFinished = false;

  try {
    const response = await fetch('/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...history.map(({ role, content }) => ({ role, content })),
        ],
        temperature: 0.7,
        max_tokens: 1024,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`خطأ من النموذج: ${response.status} ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error('المتصفح لم يستطع قراءة تدفق الرد.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;

        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        const data = JSON.parse(payload);
        const content = data.choices?.[0]?.delta?.content;

        if (typeof content === 'string' && content.length > 0) {
          if (!thinkingFinished) {
            thinkingFinished = true;
            handlers.onThinkingDone();
          }

          accumulated += content;
          handlers.onChunk(accumulated);
        }
      }
    }

    if (signal.aborted) return;

    if (!thinkingFinished) handlers.onThinkingDone();
    handlers.onComplete(accumulated);
  } catch (error) {
    if (signal.aborted || (error as Error).name === 'AbortError') {
      return;
    }

    const message =
      error instanceof Error ? error.message : 'حدث خطأ غير معروف أثناء الاتصال بالنموذج.';

    handlers.onError(
      `تعذر الاتصال بـ AhmedAI: ${message}\nتأكد أن llama-server يعمل على المنفذ 8080.`
    );
  }
}