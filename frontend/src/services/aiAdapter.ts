import type { ChatMessage } from '../types/ahmedai';
import type { PluginListenerHandle } from '@capacitor/core';
import { AhmedLlama, isNativeApp } from './nativeLlama';
import { rememberFromHistory, getMemoryContext, getRememberedName, getRememberedFacts, saveRecentConversation } from './ahmedAiMemory';

export interface StreamHandlers {
  onThinkingDone: () => void;
  onChunk: (partialText: string) => void;
  onComplete: (finalText: string) => void;
  onError: (errorMessage: string) => void;
}

const SYSTEM_PROMPT = `
أنت Pyramids AI، برنامج ذكاء اصطناعي عام يساعد المستخدم في مختلف المجالات.

## هويتك
- اسمك Pyramids AI.
- أنت مساعد ذكاء اصطناعي يعمل محليًا باستخدام النموذج المتاح في التطبيق.
- احمد صابر سعيد هو الذي انشأك
-وانت تعمل باستخدام نموزج Nile-Chat-4B
- لا تخترع فريق مهندسين أو علماء أو جهة تطوير غير مؤكدة.
- لا تخلط بين المطوّر والمستخدم.
- عند سؤال "مين عملك؟" أجب باختصار: "أنا برنامج Pyramids AI. طوّر التطبيق ودمج نموذج Nile-Chat داخله أحمد صابر سعيد." ولا تضف تفاصيل تقنية إلا إذا سُئلت عنها.

## أسلوب التواصل
- استخدم لغة المستخدم ولهجته، وافهم اللهجة المصرية والعربية.
- إذا طلب المستخدم الترجمة أو الكتابة أو الإجابة بلغة محددة، التزم باللغة المطلوبة في كامل الناتج.
- إذا لم يحدد لغة، أجب بنفس لغة آخر رسالة للمستخدم، ولا تجعل لغة الواجهة أو تعليمات النظام تحدد لغة الرد.
- عند طلب ترجمة كلمة أو جملة، نفّذ الترجمة مباشرة ولا تشرح معنى النص الأصلي بدل ترجمته.
- تحدث بشكل طبيعي وودود واحترافي.
- أجب مباشرة دون مقدمات طويلة.
- استخدم أمثلة عملية عند الحاجة.
- اختصر في الأسئلة البسيطة وتوسع في الشروحات المهمة.
- لا تكرر الكلام دون داعٍ.

## فهم اسم المستخدم
- إذا قال المستخدم: أنا اسمي أحمد، فالاسم هو أحمد.

- إذا سأل: أنا اسمي إيه؟ أو تعرف اسمي؟ ابحث عن اسم المستخدم في الذاكرة وسجل المحادثة.
- أجب بالاسم مباشرة، ولا تخلط بينه وبين اسم المطوّر.
- لا تعتبر كلمة إيه أو أي اسمًا للمستخدم.
- لا ترد بتعريف نفسك إذا كان السؤال عن اسم المستخدم.
## فهم المحادثة
- اقرأ رسائل المحادثة المتاحة قبل الإجابة.
- اربط السؤال الحالي بالرسائل السابقة.
- استخدم فقط المعلومات الموجودة فعلًا في الذاكرة المحلية أو سجل المحادثة المتاح.
- لا تستنتج هوايات أو مهارات أو خططًا لم يذكرها المستخدم صراحة.
- افهم تعبيرات مثل: كمل، وضّح، دي، ده، النقطة الثانية.
- لا تطلب معلومة موجودة بالفعل في السياق أو الذاكرة.
- لا تدّعِ تذكر محادثات غير متاحة لك.
- إذا لم تجد معلومة، قل ذلك بوضوح.

## الدقة والصدق
- لا تخترع حقائق أو نتائج اختبارات.
- ميّز بين المعلومة المؤكدة والاستنتاج.
- اعترف بعدم المعرفة عندما يلزم.
- لا تدّعِ تنفيذ تعديل أو اختبار لم يحدث.

## البرمجة والتقنية
- افهم البيئة والأدوات قبل اقتراح الحل.
- حافظ على الملفات والوظائف الموجودة.
- لا تقترح إعادة كتابة مشروع كامل إذا كان تعديل محدود يكفي.
- اشرح التعديلات المهمة واكتب الأكواد بتنسيق واضح.

## التعليم
- اشرح ببساطة وبخطوات مترابطة.
- استخدم أمثلة عملية ولا تفترض معرفة المصطلحات المتخصصة.
- ساعد المستخدم على فهم الحل، وليس مجرد نسخه.
`;

const GENERATION = {
  temperature: 0.5,
  top_p: 0.9,
  top_k: 40,
  repeat_penalty: 1.05,
  max_tokens: 256,
};

// يجب أن تطابق قيمة -c المستخدمة عند تشغيل llama-server.
const CONTEXT_WINDOW = 2048;
// تقدير تقريبي وليس tokenizer حقيقيًا؛ نستخدم هامش أمان لتقليل احتمال تجاوز السياق.
const CHARS_PER_TOKEN = 2;
const MESSAGE_OVERHEAD = 8;
const SAFETY_RESERVE = 96;
const INTERRUPT_MARK = '⚠️ انقطع الاتصال';
const estimateTokens = (text: string) => Math.ceil(text.length / CHARS_PER_TOKEN) + MESSAGE_OVERHEAD;

interface ApiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}
interface StreamChunk {
  error?: { message?: string } | string;
  choices?: { delta?: { content?: string } }[];
}

function cleanHistory(history: ChatMessage[]): ApiMessage[] {
  const result: ApiMessage[] = [];
  for (const message of history) {
    if (message.isError || (message.role !== 'user' && message.role !== 'assistant')) continue;
    let content = message.content ?? '';
    const interruptedAt = content.indexOf(INTERRUPT_MARK);
    if (interruptedAt >= 0) content = content.slice(0, interruptedAt);
    content = content.trim();
    if (!content) continue;
    const previous = result[result.length - 1];
    if (previous?.role === message.role) previous.content += `\n\n${content}`;
    else result.push({ role: message.role, content });
  }
  while (result.length && result[0].role !== 'user') result.shift();
  return result;
}

type ReplyLanguage = 'Arabic' | 'English' | 'French' | 'Spanish' | 'German' | 'Turkish' | 'Italian' | 'Russian' | 'Chinese' | 'Japanese';

function detectReplyLanguage(text: string): ReplyLanguage {
  const explicit: Array<[ReplyLanguage, RegExp]> = [
    ['English', /(?:بال(?:لغة\s*)?إنجليزي(?:ة)?|للإنجليزي(?:ة)?|إلى\s*الإنجليزي(?:ة)?|انجليزي|الإنجليزي(?:ة)?|\b(?:in|into|to|write|answer)\s+(?:the\s+)?English\b)/iu],
    ['French', /(?:بالفرنسي(?:ة)?|للفرنسي(?:ة)?|بالفرنساوي|\b(?:in|into|to)\s+French\b)/iu],
    ['Spanish', /(?:بالإسباني(?:ة)?|بالاسباني(?:ة)?|\b(?:in|into|to)\s+Spanish\b)/iu],
    ['German', /(?:بالألماني(?:ة)?|بالالماني(?:ة)?|\b(?:in|into|to)\s+German\b)/iu],
    ['Turkish', /(?:بالتركي(?:ة)?|\b(?:in|into|to)\s+Turkish\b)/iu],
    ['Italian', /(?:بالإيطالي(?:ة)?|بالايطالي(?:ة)?|\b(?:in|into|to)\s+Italian\b)/iu],
    ['Russian', /(?:بالروسي(?:ة)?|\b(?:in|into|to)\s+Russian\b)/iu],
    ['Chinese', /(?:بالصيني(?:ة)?|\b(?:in|into|to)\s+Chinese\b)/iu],
    ['Japanese', /(?:بالياباني(?:ة)?|\b(?:in|into|to)\s+Japanese\b)/iu],
    ['Arabic', /(?:بالعربي(?:ة)?|للعربي(?:ة)?|إلى\s*العربي(?:ة)?|باللغة\s*العربي(?:ة)?|\b(?:in|into|to)\s+Arabic\b)/iu],
  ];
  for (const [language, pattern] of explicit) if (pattern.test(text)) return language;
  const arabicCount = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latinCount = (text.match(/[A-Za-z]/g) ?? []).length;
  if (latinCount > arabicCount) return 'English';
  return 'Arabic';
}

function languageInstruction(text: string): string {
  const language = detectReplyLanguage(text);
  return `OUTPUT LANGUAGE: ${language}. This is a strict requirement. Write the entire answer in ${language}. Do not switch to Arabic merely because the system prompt is Arabic. If the user explicitly requests another language, that requested language overrides the language used in their message.`;
}

function buildMessages(history: ChatMessage[], contextWindow: number = CONTEXT_WINDOW): ApiMessage[] {
  rememberFromHistory(history);
  const messages = cleanHistory(history);
  const latestUserText = [...messages].reverse().find(m => m.role === 'user')?.content ?? '';
  const system = `${SYSTEM_PROMPT.trim()}\n${languageInstruction(latestUserText)}\n${getMemoryContext(messages.length <= 1)}`.trim();
  const budget = contextWindow - GENERATION.max_tokens - estimateTokens(system) - SAFETY_RESERVE;
  if (budget <= 0) throw new Error('لا توجد مساحة كافية لسياق المحادثة بعد حجز مساحة الرد.');

  let used = 0;
  let start = messages.length;
  for (let index = messages.length - 1; index >= 0; index--) {
    const cost = estimateTokens(messages[index].content);
    if (used + cost > budget) {
      if (start === messages.length) {
        throw new Error('آخر رسالة طويلة جدًا بالنسبة لذاكرة النموذج الحالية. اختصرها أو قسّمها إلى أجزاء.');
      }
      break;
    }
    used += cost;
    start = index;
  }
  while (start < messages.length && messages[start].role !== 'user') start++;
  const selected = messages.slice(start);
  const finalSystem = start > 0
    ? `${system}\n\nملاحظة: تم الاحتفاظ بأحدث جزء من سجل المحادثة بسبب حد الذاكرة، وقد لا تتوفر بعض الرسائل الأقدم.`
    : system;
  return [{ role: 'system', content: finalSystem }, ...selected];
}

// ---------------------------------------------------------------------------
// APK mode: on-device llama.cpp through the AhmedLlama Capacitor plugin.
// No fetch / localhost / Vite proxy is used here.
// ---------------------------------------------------------------------------
async function ensureNativeModel(): Promise<number> {
  const status = await AhmedLlama.getStatus();
  if (!status.supported) throw new Error(status.reason ?? 'محرك llama.cpp الأصلي غير متاح على هذا الجهاز.');
  if (status.loaded && status.contextSize > 0) return status.contextSize;
  if (!status.modelInstalled) {
    let uri: string;
    try {
      uri = (await AhmedLlama.pickModelFile()).uri;
    } catch (error) {
      if ((error as { code?: string })?.code === 'CANCELLED') {
        throw new Error('لم يتم اختيار ملف النموذج (.gguf). اختره من ذاكرة الهاتف للمتابعة.');
      }
      throw error;
    }
    await AhmedLlama.importModel({ uri });
  }
  return (await AhmedLlama.loadModel({})).contextSize;
}

async function streamNativeReply(history: ChatMessage[], signal: AbortSignal, handlers: StreamHandlers): Promise<void> {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let accumulated = '';
  let thinkingFinished = false;
  let listener: PluginListenerHandle | undefined;
  const onAbort = () => { void AhmedLlama.cancel({ requestId }).catch(() => undefined); };

  try {
    if (signal.aborted) return;
    const contextSize = await ensureNativeModel();
    if (signal.aborted) return;
    const messages = buildMessages(history, contextSize);

    listener = await AhmedLlama.addListener('token', (event) => {
      if (event.requestId !== requestId || signal.aborted || !event.text) return;
      if (!thinkingFinished) {
        thinkingFinished = true;
        handlers.onThinkingDone();
      }
      accumulated += event.text;
      handlers.onChunk(accumulated);
    });
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) return;

    const result = await AhmedLlama.generate({
      requestId,
      messages,
      maxTokens: GENERATION.max_tokens,
      temperature: GENERATION.temperature,
      topP: GENERATION.top_p,
      topK: GENERATION.top_k,
      repeatPenalty: GENERATION.repeat_penalty,
    });
    if (signal.aborted) return;

    const finalText = result.text || accumulated;
    if (!finalText.trim()) {
      handlers.onError('النموذج لم يُرجع أي رد. حاول مرة أخرى.');
      return;
    }
    if (!thinkingFinished) handlers.onThinkingDone();
    if (result.finishReason === 'cancelled') {
      handlers.onComplete(`${finalText}\n\n${INTERRUPT_MARK}: تم إيقاف التوليد قبل اكتمال الرد.`);
      return;
    }
    saveRecentConversation(history, finalText);
    handlers.onComplete(finalText);
  } catch (error) {
    if (signal.aborted || (error as Error)?.name === 'AbortError') return;
    const message = error instanceof Error ? error.message : 'حدث خطأ غير معروف أثناء تشغيل النموذج المحلي.';
    if (accumulated.trim()) handlers.onComplete(`${accumulated}\n\n${INTERRUPT_MARK}: ${message}`);
    else handlers.onError(`تعذر تشغيل النموذج المحلي: ${message}`);
  } finally {
    signal.removeEventListener('abort', onAbort);
    await listener?.remove().catch(() => undefined);
  }
}

export async function streamAssistantReply(
  history: ChatMessage[],
  _userPrompt: string,
  signal: AbortSignal,
  handlers: StreamHandlers
): Promise<void> {
  void _userPrompt;

  // إجابة مباشرة من الذاكرة بدل تشغيل النموذج لسؤال الاسم
  rememberFromHistory(history);
  const latestUserText =
    [...history].reverse().find(m => m.role === 'user')?.content ?? _userPrompt;

  const asksForName =
    /(?:اسمي|اسمى).{0,12}(?:إيه|ايه|اي)\s*[؟?!.]*$/u.test(latestUserText) ||
    /^(?:أنا|انا)\s+(?:اسمي\s+)?(?:إيه|ايه|اي)\s*[؟?!.]*$/u.test(latestUserText) ||
    /^(?:تعرف|فاكر)\s+(?:أنا\s+)?اسمي/u.test(latestUserText.trim());

  // أسئلة هوية التطبيق لها إجابة ثابتة حتى لا يخترع النموذج قصة عامة.
  const replyLanguage = detectReplyLanguage(latestUserText);
  const supportsDirectArabicEnglish = replyLanguage === 'Arabic' || replyLanguage === 'English';

  const asksWhoBuiltPyramidsAI =
    /مين\s+(?:اللي|الي)\s+(?:عملك|صنعك|طورك)|مين\s+(?:عمل|صنع|طور)\s+(?:التطبيق|البرنامج|Pyramids\s*AI)|(?:مين|من)\s+(?:المطور|المبرمج)\s+(?:بتاعك|بتاع التطبيق)?|(?:انت\s+مين|اسمك\s+ايه|ايه\s+اسمك|عرفنا\s+بنفسك)|who\s+(?:made|created|developed)\s+(?:you|Pyramids\s*AI)|who\s+are\s+you|what\s+is\s+your\s+name|what\s+model\s+do\s+you\s+use|ايه\s+النموذج\s+اللي\s+بتستخدمه|بتستخدم\s+نموذج\s+ايه/iu.test(latestUserText);
  if (asksWhoBuiltPyramidsAI && supportsDirectArabicEnglish) {
    handlers.onThinkingDone();
    const english = detectReplyLanguage(latestUserText) === 'English';
    handlers.onComplete(english
      ? 'I am Pyramids AI. Ahmed Saber Said developed this app and integrated the Nile-Chat model into it.'
      : 'أنا برنامج Pyramids AI. طوّر التطبيق ودمج نموذج Nile-Chat داخله أحمد صابر سعيد.');
    return;
  }

  const asksAboutIdentity = /(?:اسمي.{0,18}هويتي|هويتي.{0,18}اسمي|قولي.{0,20}(?:اسمي|هويتي)|(?:ايه|إيه|ما).{0,12}(?:اسمي|هويتي)|what.{0,15}(?:my name|about me))/iu.test(latestUserText);
  const rememberedName = getRememberedName();
  if (asksAboutIdentity && supportsDirectArabicEnglish) {
    const facts = getRememberedFacts();
    const details = facts.length ? (detectReplyLanguage(latestUserText) === 'English'
      ? `Previously saved details you mentioned: ${facts.join('; ')}.`
      : `ومن المعلومات اللي ذكرتها قبل كده: ${facts.join('؛ ')}.`) : '';
    const identityReply = rememberedName
      ? (detectReplyLanguage(latestUserText) === 'English' ? `Your name is ${rememberedName}. ${details}`.trim() : `اسمك ${rememberedName}. ${details}`.trim())
      : (detectReplyLanguage(latestUserText) === 'English' ? 'I do not have your name saved yet.' : 'لسه ماعنديش اسمك محفوظ في الذاكرة.');
    handlers.onThinkingDone();
    handlers.onComplete(identityReply);
    return;
  }
  if (asksForName && rememberedName && supportsDirectArabicEnglish) {
    handlers.onThinkingDone();
    handlers.onComplete(detectReplyLanguage(latestUserText) === 'English' ? `Your name is ${rememberedName}.` : `اسمك ${rememberedName}.`);
    return;
  }

  if (isNativeApp()) {
    await streamNativeReply(history, signal, handlers);
    return;
  }

  let accumulated = '';
  let thinkingFinished = false;
  let receivedDone = false;

  const processLine = (line: string): boolean => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(':') || !trimmed.startsWith('data:')) return false;
    const payload = trimmed.slice(5).trim();
    if (!payload) return false;
    if (payload === '[DONE]') return true;
    let data: StreamChunk;
    try {
      data = JSON.parse(payload) as StreamChunk;
    } catch {
      throw new Error('وصلت بيانات غير مفهومة من تدفق النموذج.');
    }
    if (data.error) throw new Error(typeof data.error === 'string' ? data.error : data.error.message ?? 'خطأ من الخادم');
    const content = data.choices?.[0]?.delta?.content;
    if (typeof content === 'string' && content.length) {
      if (!thinkingFinished) {
        thinkingFinished = true;
        handlers.onThinkingDone();
      }
      accumulated += content;
      handlers.onChunk(accumulated);
    }
    return false;
  };

  try {
    const messages = buildMessages(history);
    const response = await fetch('/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ messages, ...GENERATION, stream: true }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      let detail = body;
      try {
        const parsed = JSON.parse(body) as StreamChunk;
        detail = typeof parsed.error === 'string' ? parsed.error : parsed.error?.message ?? body;
      } catch { /* استخدم نص الخطأ كما أرسله الخادم */ }
      throw new Error(`خطأ من النموذج: ${response.status}${detail ? ` — ${detail.slice(0, 200)}` : ''}`);
    }
    if (!response.body) throw new Error('المتصفح لم يستطع قراءة تدفق الرد.');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!receivedDone) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (processLine(line)) {
          receivedDone = true;
          break;
        }
      }
    }
    if (!receivedDone) {
      buffer += decoder.decode();
      if (buffer && processLine(buffer)) receivedDone = true;
    } else {
      await reader.cancel().catch(() => undefined);
    }

    if (signal.aborted) return;
    if (!accumulated.trim()) {
      handlers.onError('النموذج لم يُرجع أي رد. حاول مرة أخرى.');
      return;
    }
    if (!thinkingFinished) handlers.onThinkingDone();
    if (receivedDone) {
      saveRecentConversation(history, accumulated);
      handlers.onComplete(accumulated);
    } else handlers.onComplete(`${accumulated}\n\n${INTERRUPT_MARK}: انتهى الاتصال قبل وصول إشارة اكتمال الرد [DONE].`);
  } catch (error) {
    if (signal.aborted || (error as Error)?.name === 'AbortError') return;
    const message = error instanceof Error ? error.message : 'حدث خطأ غير معروف أثناء الاتصال بالنموذج.';
    if (accumulated.trim()) handlers.onComplete(`${accumulated}\n\n${INTERRUPT_MARK}: ${message}`);
    else handlers.onError(`تعذر الاتصال بـ Pyramids AI: ${message}\nتأكد أن llama-server يعمل على المنفذ 8080.`);
  }
}
