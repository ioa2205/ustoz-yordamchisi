'use client'

import '@/styles/desk-assistant.css'

import { useEffect, useRef, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowUp, FileText, Mic, Presentation, X } from 'lucide-react'
import type { LessonChatMessage } from '@app/types'
import { Button, IconButton, Note, Progress, Sheet, Spark } from '@/components/desk'
import { Markdown } from '@/features/scribe/Markdown'
import { PROPOSAL_DISPLAY_FIELDS, type AssistantTarget } from './assistant-context'

export type AssistantChatStatus = 'idle' | 'thinking' | 'failed'

export type AssistantRefineState =
  | { phase: 'idle' }
  | { phase: 'refining'; instruction: string }
  | {
      phase: 'proposal'
      instruction: string
      proposed: Record<string, unknown>
      applying: boolean
    }
  | { phase: 'applied' }
  | { phase: 'failed'; instruction: string }

export interface AssistantPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  side?: 'right' | 'bottom' | undefined
  chip: { kind: AssistantTarget['kind']; title: string } | null
  withContext: boolean
  onRemoveContext: () => void
  messages: LessonChatMessage[]
  pendingQuestion?: string | null | undefined
  status: AssistantChatStatus
  refineState: AssistantRefineState
  composer: string
  onComposerChange: (value: string) => void
  onSend: () => void
  onSendStarter: (question: string) => void
  onRetry: () => void
  onQuickPrompt: (instruction: string) => void
  onApplyProposal: () => void
  onDiscardProposal: () => void
  onRetryRefine: () => void
  onMakeSlides?: (() => void) | undefined
  composerRef?: RefObject<HTMLTextAreaElement | null> | undefined
  onOpenAutoFocus?: ((event: Event) => void) | undefined
  onCloseAutoFocus?: ((event: Event) => void) | undefined
}

const STARTER_KEYS = ['one', 'two', 'three'] as const
const QUICK_KEYS = ['warmup', 'fortyMinutes', 'simpler', 'homework'] as const

function formatProposalField(
  field: (typeof PROPOSAL_DISPLAY_FIELDS)[number],
  value: unknown,
  minutesLabel: (count: number) => string,
  clearedLabel: string,
): string | null {
  if (value === undefined) return null
  if (value === null) return clearedLabel
  if (field === 'durationMinutes') {
    return typeof value === 'number' && Number.isFinite(value) ? minutesLabel(value) : null
  }
  if (Array.isArray(value)) {
    const items = value
      .map((item) => {
        if (typeof item === 'string') return item.trim()
        if (item && typeof item === 'object' && 'title' in item) {
          const obj = item as { title?: unknown; durationMinutes?: unknown }
          const name = typeof obj.title === 'string' ? obj.title.trim() : ''
          const mins =
            typeof obj.durationMinutes === 'number' && obj.durationMinutes > 0
              ? ` (${minutesLabel(obj.durationMinutes)})`
              : ''
          return name ? `${name}${mins}` : ''
        }
        return ''
      })
      .filter(Boolean)
    return items.length > 0 ? items.join(' • ') : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  return null
}

/**
 * Pure presentational Assistant drawer body inside the kit `Sheet`.
 * Receives messages, target chip, refine state and callbacks via props.
 */
export function AssistantPanel({
  open,
  onOpenChange,
  side = 'right',
  chip,
  withContext,
  onRemoveContext,
  messages,
  pendingQuestion,
  status,
  refineState,
  composer,
  onComposerChange,
  onSend,
  onSendStarter,
  onRetry,
  onQuickPrompt,
  onApplyProposal,
  onDiscardProposal,
  onRetryRefine,
  onMakeSlides,
  composerRef,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: AssistantPanelProps) {
  const t = useTranslations('app.assistant')
  const threadRef = useRef<HTMLDivElement | null>(null)
  const localInputRef = useRef<HTMLTextAreaElement>(null)
  const textareaRef = composerRef ?? localInputRef

  // Keep textarea height fitted to its content up to a calm cap.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`
  }, [composer, open, textareaRef])

  // Scroll to newest turn when messages, thinking or proposals arrive.
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const el = threadRef.current
      if (el) el.scrollTop = el.scrollHeight
    })
    return () => cancelAnimationFrame(frame)
  }, [open, messages.length, pendingQuestion, status, refineState.phase])

  const lastMessage = messages.at(-1)
  const latestIsAssistant = lastMessage?.role === 'assistant' && status === 'idle' && !pendingQuestion
  const historyMessages = latestIsAssistant ? messages.slice(0, -1) : messages
  const showEmpty =
    messages.length === 0 &&
    !pendingQuestion &&
    status === 'idle' &&
    refineState.phase === 'idle'

  const chipLabel =
    chip?.kind === 'lesson'
      ? chip.title.trim()
        ? t('chip.lesson', { title: chip.title.trim() })
        : t('chip.lessonUntitled')
      : chip?.kind === 'recap'
        ? t('chip.recap')
        : null

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      side={side}
      className="yd-asst-sheet"
      title={
        <span className="yd-asst-title">
          <Spark size="md" />
          <span>{t('title')}</span>
        </span>
      }
      closeLabel={t('close')}
      {...(onOpenAutoFocus ? { onOpenAutoFocus } : {})}
      {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
    >
      <div className="yd-asst-body">
        {chip && withContext && chipLabel ? (
          <div className="yd-asst-chip-bar">
            <span className="yd-asst-chip">
              {chip.kind === 'lesson' ? (
                <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Mic size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span className="yd-asst-chip-text">{chipLabel}</span>
              <button
                type="button"
                className="yd-asst-chip-remove"
                aria-label={t('chip.remove')}
                onClick={onRemoveContext}
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </span>
          </div>
        ) : null}

        <div
          ref={(node) => {
            threadRef.current = node
            if (node && open) {
              requestAnimationFrame(() => {
                node.scrollTop = node.scrollHeight
              })
            }
          }}
          className="yd-asst-thread"
        >
          {showEmpty ? (
            <div className="yd-asst-empty">
              <Spark size="lg" />
              <h3>{t('empty.title')}</h3>
              <p>{t('empty.body')}</p>
              <div className="yd-asst-starters">
                {STARTER_KEYS.map((key) => {
                  const text = t(`starters.${key}`)
                  return (
                    <button
                      key={key}
                      type="button"
                      className="yd-asst-starter"
                      onClick={() => onSendStarter(text)}
                    >
                      {text}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {historyMessages.map((msg, index) => (
            <MessageBubble key={`${index}-${msg.role}`} message={msg} />
          ))}

          {pendingQuestion ? (
            <MessageBubble message={{ role: 'user', content: pendingQuestion }} />
          ) : null}

          <div className="yd-asst-live" aria-live="polite" aria-atomic="false">
            {latestIsAssistant && lastMessage ? <MessageBubble message={lastMessage} /> : null}

            {status === 'thinking' ? (
              <div className="yd-asst-status-card">
                <div className="yd-asst-status-head">
                  <Spark size="sm" />
                  <span>{t('thinking')}</span>
                </div>
                <Progress indeterminate tone="assistant" label={t('thinking')} />
              </div>
            ) : null}

            {status === 'failed' ? (
              <Note
                tone="assistant"
                action={
                  <Button tone="quiet" size="sm" onClick={onRetry}>
                    {t('retry')}
                  </Button>
                }
              >
                {t('failed')}
              </Note>
            ) : null}

            {refineState.phase === 'refining' ? (
              <div className="yd-asst-status-card">
                <div className="yd-asst-status-head">
                  <Spark size="sm" />
                  <span>{t('refining')}</span>
                </div>
                <p className="yd-asst-status-sub">{refineState.instruction}</p>
                <Progress indeterminate tone="assistant" label={t('refining')} />
              </div>
            ) : null}

            {refineState.phase === 'proposal' ? (
              <div className="yd-asst-proposal">
                <div className="yd-asst-status-head">
                  <Spark size="sm" />
                  <h3>{t('proposal.title')}</h3>
                </div>
                <dl className="yd-asst-diff">
                  {PROPOSAL_DISPLAY_FIELDS.map((field) => {
                    const formatted = formatProposalField(
                      field,
                      refineState.proposed[field],
                      (count) => t('proposal.minutes', { count }),
                      t('proposal.cleared'),
                    )
                    if (!formatted) return null
                    return (
                      <div key={field} className="yd-asst-diff-row">
                        <dt>{t(`proposal.fields.${field}`)}</dt>
                        <dd>{formatted}</dd>
                      </div>
                    )
                  })}
                </dl>
                <div className="yd-asst-proposal-actions">
                  <Button
                    tone="quiet"
                    size="sm"
                    disabled={refineState.applying}
                    onClick={onDiscardProposal}
                  >
                    {t('proposal.discard')}
                  </Button>
                  <Button
                    tone="assist"
                    size="sm"
                    loading={refineState.applying}
                    onClick={onApplyProposal}
                  >
                    {t('proposal.apply')}
                  </Button>
                </div>
              </div>
            ) : null}

            {refineState.phase === 'applied' ? (
              <Note tone="success">{t('proposal.applied')}</Note>
            ) : null}

            {refineState.phase === 'failed' ? (
              <Note
                tone="assistant"
                action={
                  <Button tone="quiet" size="sm" onClick={onRetryRefine}>
                    {t('retry')}
                  </Button>
                }
              >
                {t('failed')}
              </Note>
            ) : null}
          </div>
        </div>

        <div className="yd-asst-foot">
          {chip?.kind === 'lesson' && refineState.phase !== 'proposal' ? (
            <div className="yd-asst-quick">
              <div className="yd-asst-quick-head">
                <span>{t('quick.heading')}</span>
                {onMakeSlides ? (
                  <button type="button" className="yd-asst-slides-link" onClick={onMakeSlides}>
                    <Presentation size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>{t('quick.makeSlides')}</span>
                  </button>
                ) : null}
              </div>
              <div className="yd-asst-quick-list">
                {QUICK_KEYS.map((key) => {
                  const label = t(`quick.${key}`)
                  return (
                    <button
                      key={key}
                      type="button"
                      className="yd-asst-quick-btn"
                      disabled={status === 'thinking' || refineState.phase === 'refining'}
                      onClick={() => onQuickPrompt(label)}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div className="yd-asst-composer">
            <textarea
              ref={textareaRef}
              rows={1}
              value={composer}
              onChange={(event) => onComposerChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  if (composer.trim() && status !== 'thinking') onSend()
                }
              }}
              placeholder={
                chip && withContext ? t('composerContextPlaceholder') : t('composerPlaceholder')
              }
              aria-label={t('composerLabel')}
              className="yd-asst-input"
            />
            <IconButton
              tone="primary"
              size="md"
              label={t('send')}
              icon={<ArrowUp size={18} strokeWidth={2} />}
              disabled={!composer.trim() || status === 'thinking'}
              onClick={onSend}
            />
          </div>
        </div>
      </div>
    </Sheet>
  )
}

function MessageBubble({ message }: { message: LessonChatMessage }) {
  if (message.role === 'user') {
    return (
      <div className="yd-asst-msg" data-role="user">
        <p>{message.content}</p>
      </div>
    )
  }
  return (
    <div className="yd-asst-msg" data-role="assistant">
      <span className="yd-asst-msg-spark">
        <Spark size="sm" />
      </span>
      <Markdown source={message.content} className="yd-asst-md" />
    </div>
  )
}
