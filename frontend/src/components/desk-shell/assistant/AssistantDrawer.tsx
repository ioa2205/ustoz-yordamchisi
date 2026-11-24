'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import type { LessonChatMessage } from '@app/types'
import { toast } from '@app/ui'
import { useRefineLesson, useUpdateLesson } from '@/features/lessons/hooks'
import { useLessonChat } from '@/features/live-class/useLessonChat'
import { routes } from '@/lib/routes'
import {
  buildChatArgs,
  chipFor,
  extractProposedLesson,
  pickLessonSnapshot,
  targetKey,
} from './assistant-context'
import { useAssistantStore } from './assistant-store'
import { AssistantPanel, type AssistantChatStatus, type AssistantRefineState } from './AssistantPanel'

const WIDE = '(min-width: 760px)'

function subscribeWide(onChange: () => void) {
  const media = window.matchMedia(WIDE)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** True from 760px; false on the server and through hydration. */
function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  )
}

function normalizeLanguage(locale: string): 'en' | 'ru' | 'uz' {
  if (locale === 'ru' || locale === 'uz') return locale
  return 'en'
}

/**
 * Connected assistant drawer rendered once inside `DeskChrome`.
 * Holds per-context conversation history in memory, wires `useLessonChat`,
 * and runs the lesson refine -> proposal -> apply -> undo flow.
 */
export function AssistantDrawer() {
  const t = useTranslations('app.assistant')
  const locale = useLocale()
  const router = useRouter()
  const wide = useWide()

  const open = useAssistantStore((s) => s.open)
  const seed = useAssistantStore((s) => s.seed)
  const target = useAssistantStore((s) => s.target)
  const handlers = useAssistantStore((s) => s.handlers)
  const setOpen = useAssistantStore((s) => s.setOpen)
  const clearSeed = useAssistantStore((s) => s.clearSeed)

  const activeKey = target ? targetKey(target) : 'general'
  const lessonId = target?.kind === 'lesson' ? target.id : undefined

  const [histories, setHistories] = useState<Map<string, LessonChatMessage[]>>(() => new Map())
  const [withContext, setWithContext] = useState(true)
  const [composer, setComposer] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null)
  const [status, setStatus] = useState<AssistantChatStatus>('idle')
  const [lastFailedQuestion, setLastFailedQuestion] = useState('')

  const [refineInstruction, setRefineInstruction] = useState('')
  const [refineEnqueueFailed, setRefineEnqueueFailed] = useState(false)
  const [refineApplied, setRefineApplied] = useState(false)

  const composerRef = useRef<HTMLTextAreaElement>(null)
  const returnToRef = useRef<HTMLElement | null>(null)
  const prevOpenRef = useRef(false)
  const prevKeyRef = useRef(activeKey)
  const chat = useLessonChat()
  const refine = useRefineLesson(lessonId)
  const update = useUpdateLesson()
  const refineResetRef = useRef(refine.reset)
  refineResetRef.current = refine.reset

  // Reset per-context UI toggles and refine job when switching targets.
  useEffect(() => {
    if (prevKeyRef.current !== activeKey) {
      prevKeyRef.current = activeKey
      setWithContext(true)
      setPendingQuestion(null)
      setStatus('idle')
      setLastFailedQuestion('')
      setRefineInstruction('')
      setRefineEnqueueFailed(false)
      setRefineApplied(false)
      refineResetRef.current()
    }
  }, [activeKey])

  // Capture trigger element before the drawer takes focus.
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      const active = document.activeElement
      if (
        active instanceof HTMLElement &&
        !active.closest('.yd-asst-sheet') &&
        !active.closest('.yd-hub')
      ) {
        returnToRef.current = active
      } else {
        returnToRef.current = null
      }
    }
    prevOpenRef.current = open
  }, [open])

  // Consume seed from hub hand-off and place cursor at end.
  useEffect(() => {
    if (!open || !seed) return
    setComposer(seed)
    clearSeed()
    requestAnimationFrame(() => {
      const el = composerRef.current
      if (!el) return
      el.focus()
      const len = el.value.length
      el.setSelectionRange(len, len)
    })
  }, [open, seed, clearSeed])

  const messages = useMemo(() => histories.get(activeKey) ?? [], [histories, activeKey])

  const sendQuestion = (rawText: string) => {
    const question = rawText.trim()
    if (!question || chat.isPending) return

    const contextKey = activeKey
    const currentHistory = histories.get(contextKey) ?? []
    const args = buildChatArgs({
      question,
      target,
      withContext,
      history: currentHistory,
      language: normalizeLanguage(locale),
    })

    setComposer('')
    setPendingQuestion(question)
    setStatus('thinking')
    setLastFailedQuestion('')

    chat.mutate(args, {
      onSuccess: (res) => {
        setHistories((prev) => {
          const next = new Map(prev)
          const existing = next.get(contextKey) ?? []
          next.set(contextKey, [
            ...existing,
            { role: 'user', content: question },
            { role: 'assistant', content: res.answer },
          ])
          return next
        })
        setPendingQuestion(null)
        setStatus('idle')
      },
      onError: () => {
        setPendingQuestion(null)
        setComposer(question)
        setLastFailedQuestion(question)
        setStatus('failed')
      },
    })
  }

  const runRefine = (instruction: string) => {
    if (!lessonId) return
    const trimmed = instruction.trim()
    if (!trimmed) return
    setRefineInstruction(trimmed)
    setRefineApplied(false)
    setRefineEnqueueFailed(false)
    refine.reset()
    refine.refine(
      { instruction: trimmed, mode: 'overwrite' },
      {
        onError: () => {
          setRefineEnqueueFailed(true)
        },
      },
    )
  }

  const proposed = useMemo(() => {
    if (refine.job?.status !== 'completed') return null
    return extractProposedLesson(refine.job.result)
  }, [refine.job])

  const refineState: AssistantRefineState = useMemo(() => {
    if (!lessonId) return { phase: 'idle' }
    if (refine.isPending || refine.job?.status === 'queued' || refine.job?.status === 'active') {
      return { phase: 'refining', instruction: refineInstruction }
    }
    if (proposed) {
      return {
        phase: 'proposal',
        instruction: refineInstruction,
        proposed,
        applying: update.isPending,
      }
    }
    if (
      refineEnqueueFailed ||
      refine.isError ||
      refine.job?.status === 'failed' ||
      (refine.job?.status === 'completed' && !proposed)
    ) {
      return { phase: 'failed', instruction: refineInstruction }
    }
    if (refineApplied) return { phase: 'applied' }
    return { phase: 'idle' }
  }, [
    lessonId,
    refine.isPending,
    refine.isError,
    refine.job?.status,
    proposed,
    refineInstruction,
    update.isPending,
    refineEnqueueFailed,
    refineApplied,
  ])

  const handleApplyProposal = () => {
    if (!lessonId || !proposed) return
    const snap = handlers?.snapshot?.() ?? null
    const undoPatch = snap ? pickLessonSnapshot(snap, Object.keys(proposed)) : null

    update.mutate(
      { id: lessonId, body: proposed },
      {
        onSuccess: () => {
          handlers?.onApplied?.(proposed)
          refine.reset()
          setRefineInstruction('')
          setRefineApplied(true)
          if (undoPatch && Object.keys(undoPatch).length > 0) {
            toast(t('proposal.appliedToast'), {
              action: {
                label: t('proposal.undo'),
                onClick: () => {
                  update.mutate(
                    { id: lessonId, body: undoPatch },
                    {
                      onSuccess: () => {
                        handlers?.onApplied?.(undoPatch)
                        toast.success(t('proposal.undoneToast'))
                      },
                      onError: () => {
                        toast.error(t('proposal.undoFailedToast'))
                      },
                    },
                  )
                },
              },
            })
          } else {
            toast(t('proposal.appliedToast'))
          }
        },
        onError: () => {
          refine.reset()
          setRefineEnqueueFailed(true)
        },
      },
    )
  }

  const handleDiscardProposal = () => {
    refine.reset()
    setRefineInstruction('')
    setRefineEnqueueFailed(false)
    setRefineApplied(false)
  }

  const handleMakeSlides =
    target?.kind === 'lesson'
      ? () => {
          setOpen(false)
          router.push(
            routes.create({
              kind: 'slides',
              ...(target.title.trim() ? { topic: target.title.trim() } : {}),
            }),
          )
        }
      : undefined

  return (
    <AssistantPanel
      open={open}
      onOpenChange={(nextOpen) => setOpen(nextOpen)}
      side={wide ? 'right' : 'bottom'}
      chip={chipFor(target)}
      withContext={withContext}
      onRemoveContext={() => setWithContext(false)}
      messages={messages}
      pendingQuestion={pendingQuestion}
      status={status}
      refineState={refineState}
      composer={composer}
      onComposerChange={setComposer}
      onSend={() => sendQuestion(composer)}
      onSendStarter={(question) => sendQuestion(question)}
      onRetry={() => sendQuestion(composer.trim() || lastFailedQuestion)}
      onQuickPrompt={(instruction) => runRefine(instruction)}
      onApplyProposal={handleApplyProposal}
      onDiscardProposal={handleDiscardProposal}
      onRetryRefine={() => runRefine(refineInstruction)}
      onMakeSlides={handleMakeSlides}
      composerRef={composerRef}
      onOpenAutoFocus={(event) => {
        event.preventDefault()
        requestAnimationFrame(() => {
          const el = composerRef.current
          if (!el) return
          el.focus()
          const len = el.value.length
          el.setSelectionRange(len, len)
        })
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        const saved = returnToRef.current
        returnToRef.current = null
        if (saved && saved.isConnected && saved.getClientRects().length > 0) {
          saved.focus()
          return
        }
        const visibleTrigger = Array.from(
          document.querySelectorAll<HTMLElement>('[data-assistant-trigger="true"]'),
        ).find((el) => el.getClientRects().length > 0)
        visibleTrigger?.focus()
      }}
    />
  )
}
