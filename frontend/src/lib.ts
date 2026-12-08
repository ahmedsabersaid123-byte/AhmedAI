export type Lang = 'ar' | 'en'
export type Theme = 'dark' | 'light' | 'midnight' | 'ocean' | 'emerald' | 'gray'
export interface Msg { id: string; role: 'user' | 'assistant'; text: string; error?: boolean }
export interface Chat { id: string; title: string; msgs: Msg[] }

export const THEMES: Theme[] = ['dark', 'light', 'midnight', 'ocean', 'emerald', 'gray']
export const THEME_NAMES: Record<Theme, string> = {
  dark: 'Dark Professional', light: 'Light Professional', midnight: 'Midnight',
  ocean: 'Ocean', emerald: 'Emerald', gray: 'Neutral Gray',
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function load<T>(k: string, d: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d } catch { return d }
}
export function save(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ }
}

const PLACEHOLDER =
  'واجهة AhmedAI جاهزة. هذه رسالة تجريبية مؤقتة، والخطوة القادمة هي توصيل نموذج Nile-Chat حتى تحصل على ردود حقيقية.'

// نقطة الاتصال الوحيدة بالنموذج. استبدل جسم الدالة بمنطقك الفعلي عند توصيل Nile-Chat.
export async function askModel(_history: Msg[], signal: AbortSignal): Promise<string> {
  await new Promise<void>((res, rej) => {
    const t = setTimeout(res, 1200)
    signal.addEventListener('abort', () => {
      clearTimeout(t)
      rej(new DOMException('Aborted', 'AbortError'))
    })
  })
  return PLACEHOLDER
}

export const STR = {
  ar: {
    name: 'AhmedAI', ready: 'جاهز', offline: 'غير متصل', ph: 'اكتب رسالتك...',
    note: 'قد يخطئ الذكاء الاصطناعي. تحقّق من المعلومات المهمة.',
    hello: 'مرحبًا، كيف أساعدك؟', hint: 'ابدأ بسؤال أو اختر اقتراحًا',
    sugg: ['لخّص لي نصًا', 'اشرح لي مفهومًا', 'اكتب لي كودًا', 'ساعدني في كتابة رسالة'],
    newChat: 'محادثة جديدة', search: 'بحث في المحادثات', none: 'لا توجد محادثات',
    chats: 'المحادثات', settings: 'المظهر والإعدادات', account: 'الحساب', soon: 'قريبًا',
    del: 'حذف', delAsk: 'حذف هذه المحادثة؟', retry: 'إعادة المحاولة', err: 'تعذّر الحصول على رد.',
    copy: 'نسخ', copied: 'تم النسخ', theme: 'المظهر', menu: 'القائمة', stop: 'إيقاف', send: 'إرسال',
    offBanner: 'لا يوجد اتصال بالإنترنت', lang: 'تغيير اللغة', thinking: 'يفكر',
  },
  en: {
    name: 'AhmedAI', ready: 'Ready', offline: 'Offline', ph: 'Type your message...',
    note: 'AI can make mistakes. Verify important info.',
    hello: 'Hello, how can I help?', hint: 'Start with a question or pick a suggestion',
    sugg: ['Summarize a text', 'Explain a concept', 'Write me some code', 'Help me draft a message'],
    newChat: 'New chat', search: 'Search chats', none: 'No chats yet',
    chats: 'Chats', settings: 'Appearance & settings', account: 'Account', soon: 'Coming soon',
    del: 'Delete', delAsk: 'Delete this chat?', retry: 'Retry', err: 'Could not get a reply.',
    copy: 'Copy', copied: 'Copied', theme: 'Theme', menu: 'Menu', stop: 'Stop', send: 'Send',
    offBanner: 'No internet connection', lang: 'Change language', thinking: 'Thinking',
  },
}
export type Strings = typeof STR.ar
