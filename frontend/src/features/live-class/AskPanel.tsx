'use client'

import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Send, Star } from 'lucide-react'
import type { LessonChatMessage } from '@app/types'
import { Button, Textarea } from '@/components/ua'
import { Markdown } from '@/features/scribe/Markdown'
import { useScribeStore } from '@/features/scribe/scribe-store'
import type { TranscriptEntry } from '@/features/scribe/types'
import { useLessonChat } from './useLessonChat'

function buildTranscriptContext(transcript: TranscriptEntry[], maxChars = 40000): string {
  const text = transcript
    .map((t) => (t.speakerLabel && t.speakerLabel !== 'unknown' ? `${t.speakerLabel}: ${t.text}` : t.text))
    .join('\n')
  return text.length > maxChars ? text.slice(-maxChars) : text
}

/**
 * Asking about the lesson while it runs (answers draw on the plan and the
 * notes; the history stays in the browser), and a short list of moments the
 * teacher marks from the latest note.
 */
export function AskPanel({ lessonContext }: { lessonContext: string }) {
  const t = useTranslations('scribe')
  const transcript = useScribeStore((s) => s.transcript)
  const chat = useLessonChat()

  const [messages, setMessages] = useState<LessonChatMessage[]>([])
  const [input, setInput] = useState('')
  const [highlights, setHighlights] = useState<string[]>([])
  const listRef = useRef<HTMLDivElement>(null)

  const send = () => {
    const question = input.trim()
    if (!question || chat.isPending) return
    const history = messages
    const transcriptContext = buildTranscriptContext(transcript)
    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setInput('')
    chat.mutate(
      {
        question,
        history,
        ...(lessonContext ? { lessonContext } : {}),
        ...(transcriptContext ? { transcriptContext } : {}),
      },
      {
        onSuccess: (res) => {
          setMessages((prev) => [...prev, { role: 'assistant', content: res.answer }])
          requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }))
        },
        onError: () => {
          setMessages((prev) => [...prev, { role: 'assistant', content: t('liveClass.askError') }])
        },
      },
    )
  }

  const highlightLatest = () => {
    const last = transcript.at(-1)
    if (last?.text) setHighlights((prev) => [last.text, ...prev].slice(0, 12))
  }

  return (
    <div className="ua-stack">
      <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="live-ask">
        <div className="ua-card-head">
          <h2 id="live-ask" className="ua-card-title">
            {t('liveClass.askTitle')}
          </h2>
        </div>
        <div ref={listRef} className="ua-chat" aria-live="polite">
          {messages.length === 0 ? <p className="ua-hint">{t('liveClass.askEmpty')}</p> : null}
          {messages.map((message, index) => (
            <div key={index} className="ua-chat-msg" data-role={message.role}>
              {message.role === 'assistant' ? <Markdown source={message.content} /> : <p>{message.content}</p>}
            </div>
          ))}
          {chat.isPending ? (
            <p className="ua-chat-msg ua-chat-wait" data-role="assistant">
              <Loader2 size={15} className="ua-spin" aria-hidden="true" />
              {t('liveClass.thinking')}
            </p>
          ) : null}
        </div>
        <div className="ua-chat-input">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                send()
              }
            }}
            rows={2}
            placeholder={t('liveClass.askPlaceholder')}
            aria-label={t('liveClass.askPlaceholder')}
          />
          <Button tone="primary" iconOnly onClick={send} disabled={!input.trim() || chat.isPending} aria-label={t('liveClass.ask')}>
            <Send size={18} aria-hidden="true" />
          </Button>
        </div>
      </section>

      <section className="ua-card ua-in" style={{ ['--i' as string]: 3 }} aria-labelledby="live-marks">
        <div className="ua-card-head">
          <h2 id="live-marks" className="ua-card-title">
            {t('liveClass.highlightTitle')}
          </h2>
          <Button size="sm" icon={<Star size={16} aria-hidden="true" />} onClick={highlightLatest} disabled={transcript.length === 0}>
            {t('liveClass.highlight')}
          </Button>
        </div>
        {highlights.length === 0 ? (
          <p className="ua-hint">{t('liveClass.highlightEmpty')}</p>
        ) : (
          <ul className="ua-notes">
            {highlights.map((text, index) => (
              <li key={index}>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
