'use client'

import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Send, Sparkles, Star } from 'lucide-react'
import type { LessonChatMessage } from '@app/types'
import { Button, Textarea, cn } from '@app/ui'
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
 * The LiveClassMode right rail: a Gemini chat grounded in the lesson plan +
 * live transcript (history kept client-side), plus a "Highlight" list the
 * teacher pins from the latest transcript.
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
          requestAnimationFrame(() => {
            listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
          })
        },
        onError: (err) => {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: `⚠️ ${err.message ?? 'Could not reach the assistant.'}` },
          ])
        },
      },
    )
  }

  const highlightLatest = () => {
    const last = transcript.at(-1)
    if (last?.text) setHighlights((prev) => [last.text, ...prev].slice(0, 12))
  }

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Highlights */}
      <section className="rounded-lg border p-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Star className="size-4 text-warning" />
            {t('liveClass.highlightTitle')}
          </h3>
          <Button variant="outline" size="sm" onClick={highlightLatest} disabled={transcript.length === 0}>
            {t('liveClass.highlight')}
          </Button>
        </div>
        {highlights.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">{t('liveClass.highlightEmpty')}</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {highlights.map((h, i) => (
              <li key={i} className="rounded bg-warning/10 px-2 py-1 text-xs">
                {h}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Chat — an AI surface, so the accent here is coral (§2: coral = intelligence). */}
      <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-border">
        <h3 className="flex items-center gap-1.5 border-b border-border p-3 text-sm font-semibold">
          <Sparkles className="size-4 text-ai-strong" />
          {t('liveClass.askTitle')}
        </h3>
        <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
          {messages.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">{t('liveClass.askEmpty')}</p>
          ) : (
            messages.map((m, i) => (
              <div
                key={i}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm',
                  m.role === 'user'
                    ? 'ml-6 bg-secondary text-foreground'
                    : 'mr-6 border border-ai/20 bg-ai-soft/50 dark:bg-ai-soft/30',
                )}
              >
                {m.role === 'assistant' ? <Markdown source={m.content} /> : <p>{m.content}</p>}
              </div>
            ))
          )}
          {chat.isPending ? (
            <div className="mr-6 flex items-center gap-2 rounded-lg border border-ai/20 bg-ai-soft/40 px-3 py-2 text-xs text-ai-strong dark:bg-ai-soft/20">
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
              {t('liveClass.thinking')}
            </div>
          ) : null}
        </div>
        <div className="flex items-end gap-2 border-t border-border p-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            rows={2}
            placeholder={t('liveClass.askPlaceholder')}
            className="min-h-0 resize-none"
          />
          <Button
            variant="ai"
            size="icon"
            onClick={send}
            disabled={!input.trim() || chat.isPending}
            aria-label={t('liveClass.ask')}
          >
            <Send className="size-4" />
          </Button>
        </div>
      </section>
    </div>
  )
}
