import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy, RotateCw } from 'lucide-react'
import type { Msg, Strings } from './lib'

function CodeBlock({ lang, text, t }: { lang: string; text: string; t: Strings }) {
  const [ok, setOk] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500) } catch { /* ignore */ }
  }
  return (
    <div className="code" dir="ltr">
      <div className="code-h">
        <span>{lang || 'code'}</span>
        <button onClick={copy}>{ok ? <Check size={14} /> : <Copy size={14} />}{ok ? t.copied : t.copy}</button>
      </div>
      <pre><code>{text}</code></pre>
    </div>
  )
}

export default function Message({ msg, t, onRetry }: { msg: Msg; t: Strings; onRetry: () => void }) {
  if (msg.role === 'user') return <div className="m u">{msg.text}</div>
  if (msg.error) {
    return (
      <div className="m a err">
        <span>{t.err}</span>
        <button onClick={onRetry}><RotateCw size={14} />{t.retry}</button>
      </div>
    )
  }
  const Pre = ({ children }: { children?: ReactNode }) => {
    const el = children as ReactElement<{ className?: string; children?: ReactNode }>
    const lang = /language-(\w+)/.exec(el?.props?.className || '')?.[1] || ''
    const text = String(el?.props?.children ?? '').replace(/\n$/, '')
    return <CodeBlock lang={lang} text={text} t={t} />
  }
  return (
    <div className="m a md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ pre: Pre }}>{msg.text}</ReactMarkdown>
    </div>
  )
}
