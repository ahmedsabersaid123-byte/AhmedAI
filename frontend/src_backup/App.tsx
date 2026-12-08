import { useEffect, useState, useRef } from 'react'
import {
  Menu, Plus, Search, Settings2, Sun, Moon, Send,
  Paperclip, Mic, X, Sparkles, Languages, Trash2
} from 'lucide-react'
import './App.css'

type Message = {
  id: number
  role: 'user' | 'assistant'
  text: string
}

type Chat = {
  id: number
  title: string
  messages: Message[]
}

type Theme = 'midnight' | 'light' | 'cyber' | 'emerald' | 'sand' | 'ocean'

const themes: { id: Theme; name: string }[] = [
  { id: 'midnight', name: 'Midnight' },
  { id: 'light', name: 'Light' },
  { id: 'cyber', name: 'Cyber' },
  { id: 'emerald', name: 'Emerald' },
  { id: 'sand', name: 'Sand' },
  { id: 'ocean', name: 'Ocean' },
]

const createChat = (): Chat => ({
  id: Date.now() + Math.random(),
  title: 'محادثة جديدة',
  messages: [],
})

function App() {
  const [chats, setChats] = useState<Chat[]>(() => {
    try {
      const saved = localStorage.getItem('ahmedai-chats')
      return saved ? JSON.parse(saved) : [createChat()]
    } catch {
      return [createChat()]
    }
  })

  const [activeId, setActiveId] = useState<number>(() => chats[0]?.id ?? 1)
  const [input, setInput] = useState('')
  const [theme, setTheme] = useState<Theme>(() =>
    (localStorage.getItem('ahmedai-theme') as Theme) || 'midnight'
  )
  const [language, setLanguage] = useState<'ar' | 'en'>('ar')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [thinkingChatId, setThinkingChatId] = useState<number | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const activeChat = chats.find(chat => chat.id === activeId) ?? chats[0]
  const isArabic = language === 'ar'
  const isThinking = thinkingChatId === activeId

  useEffect(() => {
    localStorage.setItem('ahmedai-chats', JSON.stringify(chats))
  }, [chats])

  useEffect(() => {
    localStorage.setItem('ahmedai-theme', theme)
  }, [theme])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [activeChat?.messages, isThinking])

  const filteredChats = chats.filter(chat =>
    chat.title.toLowerCase().includes(search.toLowerCase())
  )

  function newChat() {
    const chat = createChat()
    setChats(prev => [chat, ...prev])
    setActiveId(chat.id)
    setInput('')
    setThinkingChatId(null)
    setSidebarOpen(false)
    setTimeout(() => textareaRef.current?.focus(), 100)
  }

  function sendMessage() {
    const text = input.trim()
    if (!text || !activeChat || thinkingChatId !== null) return

    const chatId = activeId
    const userMessage: Message = {
      id: Date.now(),
      role: 'user',
      text,
    }

    setChats(prev => prev.map(chat =>
      chat.id === chatId
        ? {
            ...chat,
            title: chat.messages.length === 0
              ? text.slice(0, 32)
              : chat.title,
            messages: [...chat.messages, userMessage],
          }
        : chat
    ))

    setInput('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    setThinkingChatId(chatId)

    // رد تجريبي مؤقت حتى يتم ربط نموذج Nile-Chat
    setTimeout(() => {
      const assistantMessage: Message = {
        id: Date.now() + 1,
        role: 'assistant',
        text: isArabic
          ? 'واجهة AhmedAI جاهزة. هذه رسالة تجريبية مؤقتة، والخطوة القادمة هي توصيل نموذج Nile-Chat حتى تحصل على ردود حقيقية.'
          : 'AhmedAI interface is ready. This is a temporary demo response. The next step is connecting Nile-Chat for real answers.',
      }

      setChats(prev => prev.map(chat =>
        chat.id === chatId
          ? { ...chat, messages: [...chat.messages, assistantMessage] }
          : chat
      ))

      setThinkingChatId(current => current === chatId ? null : current)
    }, 1100)
  }

  function deleteChat(id: number) {
    const remaining = chats.filter(chat => chat.id !== id)
    const next = remaining.length ? remaining : [createChat()]
    setChats(next)

    if (activeId === id) {
      setActiveId(next[0].id)
      setThinkingChatId(null)
    }
  }

  function resizeTextarea(value: string) {
    setInput(value)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 150) + 'px'
    }
  }

  return (
    <main className={`app theme-${theme}`} dir={isArabic ? 'rtl' : 'ltr'}>

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="side-top">
          <div className="brand">
            <div className="brand-letter">A</div>
            <div>
              <strong>AhmedAI</strong>
              <small>AI Assistant</small>
            </div>
          </div>

          <button className="icon-btn mobile-close"
            onClick={() => setSidebarOpen(false)} aria-label="Close">
            <X />
          </button>

          <button className="icon-btn desktop-close"
            onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <Menu />
          </button>
        </div>

        <button className="new-chat" onClick={newChat}>
          <Plus size={19} />
          {isArabic ? 'محادثة جديدة' : 'New chat'}
        </button>

        <div className="search-box">
          <Search size={17} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={isArabic ? 'بحث في المحادثات' : 'Search chats'}
          />
        </div>

        <div className="history-label">
          {isArabic ? 'محادثاتك' : 'Your chats'}
        </div>

        <div className="chat-list">
          {filteredChats.map(chat => (
            <div key={chat.id}
              className={`chat-item ${chat.id === activeId ? 'active' : ''}`}>

              <button className="chat-select"
                onClick={() => {
                  setActiveId(chat.id)
                  setSidebarOpen(false)
                }}>
                <span>{chat.title}</span>
              </button>

              <button className="delete-chat"
                onClick={() => deleteChat(chat.id)}
                aria-label="Delete conversation">
                <Trash2 size={15} />
              </button>
            </div>
          ))}

          {filteredChats.length === 0 && (
            <p className="empty-search">
              {isArabic ? 'لا توجد نتائج' : 'No results'}
            </p>
          )}
        </div>

        <div className="side-bottom">
          <div className="profile">
            <div className="avatar">A</div>
            <div className="profile-info">
              <strong>{isArabic ? 'حساب محلي' : 'Local account'}</strong>
              <small>{isArabic ? 'الوضع المحلي' : 'Local mode'}</small>
            </div>
            <button className="icon-btn"
              onClick={() => setSettingsOpen(!settingsOpen)}
              aria-label="Settings">
              <Settings2 size={19} />
            </button>
          </div>

          {settingsOpen && (
            <div className="settings-panel">
              <div className="settings-title">
                {isArabic ? 'المظهر' : 'Appearance'}
              </div>

              <div className="theme-grid">
                {themes.map(item => (
                  <button key={item.id}
                    className={`theme-choice ${theme === item.id ? 'selected' : ''}`}
                    onClick={() => setTheme(item.id)}>
                    <span className={`theme-dot dot-${item.id}`} />
                    {item.name}
                  </button>
                ))}
              </div>

              <button className="language-btn"
                onClick={() => setLanguage(isArabic ? 'en' : 'ar')}>
                <Languages size={17} />
                {isArabic ? 'English' : 'العربية'}
              </button>
            </div>
          )}

          <div className="version">AhmedAI · Preview</div>
        </div>
      </aside>

      {sidebarOpen && (
        <button className="backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu" />
      )}

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-start">
            <button className="icon-btn menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu">
              <Menu />
            </button>

            <div className="mobile-brand">
              <strong>AhmedAI</strong>
            </div>

            <div className="model-label">
              <span className="status-dot" />
              {isArabic ? 'مساعد ذكي' : 'AI Assistant'}
            </div>
          </div>

          <div className="topbar-actions">
            <button className="icon-btn"
              onClick={() => setTheme(theme === 'light' ? 'midnight' : 'light')}
              aria-label="Toggle theme">
              {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
            </button>

            <button className="icon-btn"
              onClick={() => setLanguage(isArabic ? 'en' : 'ar')}
              aria-label="Change language">
              <Languages size={19} />
            </button>
          </div>
        </header>

        <div className="conversation">
          {activeChat?.messages.length ? (
            <div className="messages">
              {activeChat.messages.map(message => (
                <div key={message.id}
                  className={`message-row ${message.role}`}>
                  <div className="message-content">
                    <div className="message-text">{message.text}</div>
                  </div>
                </div>
              ))}

              {isThinking && (
  <div className="thinking-row">
    <div className="thinking-label">
      {isArabic ? 'يفكر' : 'Thinking'}
    </div>
    <div className="thinking-dots">
      <span />
      <span />
      <span />
    </div>
  </div>
)}
<div ref={bottomRef} />
</div>
) : (
<div className="welcome">
  <div className="welcome-logo">
    <Sparkles size={27} />
  </div>

  <div className="eyebrow">
    {isArabic ? 'مساعدك الذكي الشخصي' : 'YOUR AI ASSISTANT'}
  </div>

  <h1>
    {isArabic
      ? <>كيف يمكنني <span>مساعدتك؟</span></>
      : <>How can I <span>help you?</span></>}
  </h1>

  <p>
    {isArabic
      ? 'اسأل، تعلّم، اكتشف، وابدأ أفكارك من هنا.'
      : 'Ask, learn, explore, and bring your ideas to life.'}
  </p>

  <div className="suggestions">
    <button onClick={() => setInput(
      isArabic ? 'ساعدني أتعلم البرمجة خطوة بخطوة' : 'Help me learn programming'
    )}>
      <span>⌘</span>
      <strong>{isArabic ? 'البرمجة والتقنية' : 'Programming'}</strong>
      <small>{isArabic ? 'اكتب كودًا وافهمه' : 'Build and understand code'}</small>
    </button>

    <button onClick={() => setInput(
      isArabic ? 'اشرح لي فكرة علمية بطريقة بسيطة' : 'Explain a science concept'
    )}>
      <span>✳</span>
      <strong>{isArabic ? 'التعلّم والمعرفة' : 'Learning'}</strong>
      <small>{isArabic ? 'اكتشف أفكارًا جديدة' : 'Explore new ideas'}</small>
    </button>

    <button onClick={() => setInput(
      isArabic ? 'ساعدني في تنظيم أفكاري' : 'Help me organize my ideas'
    )}>
      <span>◈</span>
      <strong>{isArabic ? 'الأفكار والتخطيط' : 'Ideas & planning'}</strong>
      <small>{isArabic ? 'حوّل أفكارك إلى خطوات' : 'Turn ideas into plans'}</small>
    </button>
  </div>
</div>
)}
</div>

<div className="composer-wrap">
  <div className="composer">
    <textarea
      ref={textareaRef}
      value={input}
      onChange={e => resizeTextarea(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          sendMessage()
        }
      }}
      placeholder={isArabic ? 'اكتب رسالتك...' : 'Message...'}
      rows={1}
      disabled={thinkingChatId !== null}
    />

    <div className="composer-tools">
      <div className="composer-left">
        <button className="tool-btn"
          title={isArabic ? 'إرفاق ملف قريبًا' : 'Attachments coming soon'}>
          <Paperclip size={18} />
        </button>
        <button className="tool-btn"
          title={isArabic ? 'الصوت قريبًا' : 'Voice coming soon'}>
          <Mic size={18} />
        </button>
      </div>

      <button
        className={`send-btn ${input.trim() && !isThinking ? 'ready' : ''}`}
        onClick={sendMessage}
        disabled={!input.trim() || thinkingChatId !== null}
        aria-label="Send">
        <Send size={18} />
      </button>
    </div>
  </div>

  <div className="disclaimer">
    {isArabic
      ? 'قد يخطئ الذكاء الاصطناعي. تحقّق من المعلومات المهمة.'
      : 'AI can make mistakes. Check important information.'}
  </div>
</div>
</section>
</main>
)
}

export default App
