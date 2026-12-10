const MEMORY_KEY = 'ahmedai_long_term_memory_v2';
const OLD_MEMORY_KEY = 'ahmedai_long_term_memory_v1';

interface MemoryData {
  name: string | null;
  facts: string[];
  recentConversation: string[];
}

const EMPTY: MemoryData = {
  name: null,
  facts: [],
  recentConversation: [],
};

function loadMemory(): MemoryData {
  try {
    let raw = localStorage.getItem(MEMORY_KEY);

    // ترحيل بيانات الذاكرة القديمة مرة واحدة
    if (!raw) {
      const oldRaw = localStorage.getItem(OLD_MEMORY_KEY);
      if (oldRaw) {
        const old = JSON.parse(oldRaw);
        const migrated: MemoryData = {
          name: typeof old.name === 'string' ? old.name : null,
          facts: Array.isArray(old.facts)
            ? old.facts.filter((x: unknown) => typeof x === 'string').slice(-30)
            : [],
          recentConversation: [],
        };
        saveMemory(migrated);
        return migrated;
      }
    }

    if (!raw) return { ...EMPTY };

    const data = JSON.parse(raw);
    return {
      name: typeof data.name === 'string' ? data.name : null,
      facts: Array.isArray(data.facts)
        ? data.facts.filter((x: unknown) => typeof x === 'string').slice(-30)
        : [],
      recentConversation: Array.isArray(data.recentConversation)
        ? data.recentConversation.filter((x: unknown) => typeof x === 'string' && x.startsWith('المستخدم:')).slice(-8)
        : [],
    };
  } catch {
    return { ...EMPTY };
  }
}

function saveMemory(memory: MemoryData): void {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // لا نوقف المحادثة بسبب التخزين
  }
}

export function rememberFromHistory(
  history: { role: string; content: string }[],
): void {
  const memory = loadMemory();
  let changed = false;

  for (const message of history) {
    if (message.role !== 'user') continue;

    const text = (message.content || '').trim();
    if (!text || text.length > 1000) continue;

    // تجاهل سؤال «أنا اسمي إيه؟» حتى لا تُحفظ «إيه/أي» كاسم.
    const asksForOwnName = /(?:اسمي|اسمى)\s*(?:إيه|ايه|اي)(?:\s*[؟?!.]*)?$/u.test(text);
    if (!asksForOwnName) {
      const nameMatch = text.match(/(?:أنا|انا)\s+اسمي\s+([ء-ي]{2,25})(?=\s*(?:[،,.!؟]|$)|\s+(?:وبحب|وأحب|وبفضل|ومهتم))/u)
        ?? text.match(/(?:^|[،.!؟]\s*)اسمي\s+([ء-ي]{2,25})(?=\s*(?:[،,.!؟]|$))/u);
      if (nameMatch?.[1]) {
        const name = nameMatch[1].trim();
        if (!['اي', 'أي', 'إيه', 'ايه', 'مين', 'ماذا', 'ما'].includes(name)) {
          if (memory.name !== name) {
            memory.name = name;
            changed = true;
          }
        }
      }
    }

    const patterns = [
      /(?:بحب|أحب|بعشق|مهتم بـ)\s+([^،,.!؟\n]{2,65})/gu,
      /(?:أفضل|افضل|بفضل)\s+([^،,.!؟\n]{2,65})/gu,
    ];

    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        const fact = match[1].split(/\s+(?:وبعدها|وبعدين|وبسأل|بسأل|وبس|ثم|بعد كده|وأنا|وانا|انا)(?:\s|$)/u)[0].trim();
        const entry = `اهتمام أو تفضيل: ${fact}`;

        if (fact.length >= 2 && !memory.facts.includes(entry)) {
          memory.facts.push(entry);
          changed = true;
        }
      }
    }
  }

  memory.facts = memory.facts.slice(-30);
  if (changed) saveMemory(memory);
}

// لا نحفظ المحادثة السابقة إلا بعد اكتمال رد المساعد بنجاح
export function saveRecentConversation(
  history: { role: string; content: string }[],
  assistantReply: string,
): void {
  const memory = loadMemory();

  // Keep only user utterances. Old assistant replies can contaminate later chats on a small model.
  const recent = history
    .filter(m =>
      m.role === 'user' &&
      typeof m.content === 'string' &&
      m.content.trim()
    )
    .slice(-8)
    .map(m => `المستخدم: ${m.content.trim().slice(0, 350)}`);
  void assistantReply;

  memory.recentConversation = recent.slice(-8);
  saveMemory(memory);
}

export function getRememberedName(): string | null {
  const name = loadMemory().name;
  if (!name || ['اي', 'أي', 'إيه', 'ايه', 'مين', 'ماذا', 'ما'].includes(name.trim())) return null;
  return name;
}

export function getMemoryContext(includeRecentConversation = false): string {
  const memory = loadMemory();
  const sections: string[] = [];

  const rememberedName = getRememberedName();
  if (rememberedName) {
    sections.push(`اسم المستخدم الذي ذكره بنفسه هو: ${rememberedName}.`);
  }

  if (memory.facts.length) {
    sections.push(
      'معلومات واهتمامات ذكرها المستخدم:\n' +
      memory.facts.map(x => `- ${x}`).join('\n')
    );
  }

  if (includeRecentConversation && memory.recentConversation.length) {
    sections.push(
      '## مقتطف من آخر محادثة مكتملة\n' +
      memory.recentConversation.join('\n')
    );
  }

  if (!sections.length) return '';

  return `
## ذاكرة المستخدم
المعلومات التالية محفوظة محليًا من محادثات سابقة.
- اسم المستخدم مختلف عن اسم المساعد والمطوّر.
- عند السؤال عن اسم المستخدم، استخدم الاسم المحفوظ.
- لا تعتبر كلمة إيه أو أي اسمًا للمستخدم.
- استخدم المحادثة السابقة فقط عندما يكون السؤال مرتبطًا بها.
- لا تخترع معلومات غير محفوظة.

${sections.join('\n\n')}
`;
}


export function getRememberedFacts(): string[] {
  return loadMemory().facts
    .map((fact) => fact.replace(/^اهتمام أو تفضيل:\s*/u, '').trim())
    .filter(Boolean);
}
