'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { Classroom } from '@app/types'
import { toast } from '@app/ui'
import { useSubjectOptions } from '@/features/_shared/content-list/useSubjectOptions'
import { useDefaultContentLanguage } from '@/features/_shared/useDefaultContentLanguage'
import { getFromCacheList } from '@/features/_shared/format'
import { useClassroom, useClassrooms } from '@/features/classrooms/hooks'
import { useGenerateLesson, useLesson } from '@/features/lessons/hooks'
import { useCreatePresentation } from '@/features/presentations/hooks'
import { useCreateQuiz } from '@/features/quizzes/hooks'
import { useCreateResource } from '@/features/resources/hooks'
import { useClassroomSyllabus } from '@/features/syllabus/hooks'
import { routes } from '@/lib/routes'
import { useUiStore } from '@/stores/ui-store'
import { CAN_DRAFT } from './capabilities'
import {
  buildBlankDoc,
  buildGenerateRequest,
  extractGeneratedLessonId,
  extractGeneratedLessonTitle,
  normalizeGrade,
  validate,
  type CreateErrors,
  type CreateForm,
  type CreateInitialParams,
} from './create-request'
import { CreateContent } from './CreateContent'
import type { DraftingPhase } from './parts/DraftingCard'

const DRAFT_TIMEOUT_MS = 90_000

export function CreateView({ initial }: { initial: CreateInitialParams }) {
  const t = useTranslations('app.create')
  const router = useRouter()
  const queryClient = useQueryClient()
  const defaultLanguage = useDefaultContentLanguage()
  const defaultLessonMinutes = useUiStore((s) => s.defaultLessonMinutes)

  const [form, setForm] = useState<CreateForm>(() => ({
    kind: initial.kind ?? 'lesson',
    classroomId: initial.classroomId ?? null,
    eventId: initial.eventId ?? null,
    fromId: initial.fromId ?? null,
    topic: initial.topic ?? '',
    subject: initial.subject ?? '',
    grade: normalizeGrade(initial.grade),
    language: defaultLanguage,
    durationMinutes: 45,
    notes: '',
    handoutKind: 'WORKSHEET',
  }))

  const [errors, setErrors] = useState<CreateErrors>({})
  const [phase, setPhase] = useState<DraftingPhase>('idle')
  const [generatedId, setGeneratedId] = useState<string | null>(null)
  const [generatedTitle, setGeneratedTitle] = useState<string | null>(null)

  const durationTouchedRef = useRef(false)
  const seededFromIdRef = useRef<string | null>(null)
  const seededClassIdRef = useRef<string | null>(null)
  const lastFailedJobIdRef = useRef<string | null>(null)

  // Sync device default lesson length after mount so SSR and first client paint match.
  useEffect(() => {
    if (!durationTouchedRef.current) {
      setForm((current) =>
        current.durationMinutes === defaultLessonMinutes
          ? current
          : { ...current, durationMinutes: defaultLessonMinutes },
      )
    }
  }, [defaultLessonMinutes])

  const classroomsQuery = useClassrooms({ archived: false, pageSize: 50 })
  const listedClassrooms = useMemo(
    () => getFromCacheList<Classroom>(classroomsQuery.data?.pages),
    [classroomsQuery.data],
  )
  const missingSelectedClass =
    Boolean(form.classroomId) && !listedClassrooms.some((c) => c.id === form.classroomId)
  const detailClassQuery = useClassroom(missingSelectedClass ? (form.classroomId ?? undefined) : undefined)
  const classrooms = useMemo(() => {
    if (detailClassQuery.data && !listedClassrooms.some((c) => c.id === detailClassQuery.data.id)) {
      return [detailClassQuery.data, ...listedClassrooms]
    }
    return listedClassrooms
  }, [detailClassQuery.data, listedClassrooms])

  const syllabusQuery = useClassroomSyllabus(form.classroomId || undefined)
  const topics = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const unit of syllabusQuery.data?.units ?? []) {
      for (const topic of unit.topics) {
        const title = topic.title.trim()
        if (title && !seen.has(title.toLowerCase())) {
          seen.add(title.toLowerCase())
          out.push(title)
        }
      }
    }
    return out
  }, [syllabusQuery.data])

  const subjectOptions = useSubjectOptions(form.subject)
  const fromLessonQuery = useLesson(form.fromId || undefined)
  const fromLessonData = fromLessonQuery.data as
    | { title?: string; subject?: string; gradeLevel?: string | null; classroomId?: string | null }
    | undefined

  // Prefill from source lesson when `?from=<lessonId>` is present.
  useEffect(() => {
    if (!form.fromId || !fromLessonData || seededFromIdRef.current === form.fromId) return
    seededFromIdRef.current = form.fromId
    setForm((current) => ({
      ...current,
      topic: current.topic || fromLessonData.title?.trim() || '',
      subject: current.subject || fromLessonData.subject?.trim() || '',
      grade: current.grade || normalizeGrade(fromLessonData.gradeLevel),
      classroomId: current.classroomId || fromLessonData.classroomId || null,
    }))
  }, [form.fromId, fromLessonData])

  // Prefill empty subject/grade when the initial classroom resolves.
  useEffect(() => {
    if (!form.classroomId || seededClassIdRef.current === form.classroomId) return
    const picked = classrooms.find((c) => c.id === form.classroomId)
    if (!picked) return
    seededClassIdRef.current = picked.id
    const nextSubject = picked.subject?.trim() ?? ''
    const nextGrade = normalizeGrade(picked.gradeLevel)
    setForm((current) => ({
      ...current,
      subject: current.subject || nextSubject,
      grade: current.grade || nextGrade,
    }))
  }, [form.classroomId, classrooms])

  const generate = useGenerateLesson()
  const createSlides = useCreatePresentation()
  const createQuiz = useCreateQuiz()
  const createHandout = useCreateResource()

  // React to lesson generation job progress/completion/failure.
  useEffect(() => {
    if (phase !== 'drafting' || !generate.jobId || !generate.job) return
    if (generate.job.status === 'completed') {
      const id = extractGeneratedLessonId(generate.job.result)
      if (id) {
        setGeneratedId(id)
        setGeneratedTitle(extractGeneratedLessonTitle(generate.job.result) ?? (form.topic.trim() || null))
        setPhase('done')
        void queryClient.invalidateQueries({ queryKey: ['lessons', 'list'] })
        void queryClient.invalidateQueries({ queryKey: ['library', 'list'] })
        void queryClient.invalidateQueries({ queryKey: ['calendar', 'events'] })
      } else {
        setPhase('failed')
      }
    } else if (generate.job.status === 'failed') {
      if (lastFailedJobIdRef.current !== generate.jobId) {
        lastFailedJobIdRef.current = generate.jobId
      }
      setPhase('failed')
    }
  }, [phase, generate.jobId, generate.job, form.topic, queryClient])

  // Calm timeout guard while drafting.
  useEffect(() => {
    if (phase !== 'drafting') return
    const timer = window.setTimeout(() => {
      setPhase('failed')
    }, DRAFT_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  function handlePatch<K extends keyof CreateForm>(key: K, value: CreateForm[K]) {
    if (key === 'durationMinutes') durationTouchedRef.current = true
    setForm((current) => ({ ...current, [key]: value }))
    if (key === 'topic' || key === 'subject' || key === 'grade') {
      const errorKey: keyof CreateErrors = key
      setErrors((current) => {
        if (!(errorKey in current)) return current
        const next = { ...current }
        delete next[errorKey]
        return next
      })
    }
    if (key === 'kind' && phase !== 'idle') {
      generate.reset()
      setPhase('idle')
      setGeneratedId(null)
      setGeneratedTitle(null)
    }
  }

  function handleClassroomChange(nextId: string | null) {
    seededClassIdRef.current = nextId
    const picked = nextId ? classrooms.find((c) => c.id === nextId) : undefined
    setForm((current) => ({
      ...current,
      classroomId: nextId,
      subject: picked?.subject?.trim() || (nextId ? current.subject : current.subject),
      grade: normalizeGrade(picked?.gradeLevel) || (nextId ? current.grade : current.grade),
    }))
    setErrors((current) => (current.topic ? { topic: current.topic } : {}))
  }

  function focusFirstInvalid() {
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('#yd-create-form [aria-invalid="true"]')?.focus()
    })
  }

  async function submitForm() {
    const found = validate(form)
    // Even with a class chosen, the backend schemas require non-empty subject (and gradeLevel for lessons).
    if (form.classroomId) {
      if (!form.subject.trim()) found.subject = 'required'
      if (CAN_DRAFT[form.kind] && !form.grade.trim()) found.grade = 'required'
    }
    setErrors(found)
    if (found.topic || found.subject || found.grade) {
      focusFirstInvalid()
      return
    }

    if (CAN_DRAFT[form.kind]) {
      generate.reset()
      lastFailedJobIdRef.current = null
      setGeneratedId(null)
      setGeneratedTitle(null)
      setPhase('drafting')
      try {
        await generate.enqueueAsync(buildGenerateRequest(form))
      } catch {
        setPhase('failed')
      }
      return
    }

    const blank = buildBlankDoc(form)
    try {
      let created: Record<string, unknown>
      if (blank.kind === 'slides') {
        created = await createSlides.mutateAsync(blank.body)
      } else if (blank.kind === 'quiz') {
        created = await createQuiz.mutateAsync(blank.body)
      } else {
        created = await createHandout.mutateAsync(blank.body)
      }
      const id = typeof created.id === 'string' ? created.id : ''
      if (id) {
        router.push(routes.doc(blank.kind, id))
      } else {
        toast.error(t('drafting.createFailedToast'))
      }
    } catch {
      toast.error(t('drafting.createFailedToast'))
    }
  }

  function handleResetDraft() {
    generate.reset()
    setGeneratedId(null)
    setGeneratedTitle(null)
    setPhase('idle')
  }

  const submitting =
    generate.isPending ||
    createSlides.isPending ||
    createQuiz.isPending ||
    createHandout.isPending

  const jobStatus =
    generate.job?.status === 'queued' || generate.job?.status === 'active'
      ? generate.job.status
      : undefined

  return (
    <CreateContent
      form={form}
      errors={errors}
      classrooms={classrooms}
      subjectOptions={subjectOptions}
      topics={topics}
      fromLessonTitle={fromLessonData?.title}
      phase={phase}
      progress={generate.job?.progress}
      jobStatus={jobStatus}
      generatedId={generatedId}
      generatedTitle={generatedTitle}
      submitting={submitting}
      onPatch={handlePatch}
      onClassroomChange={handleClassroomChange}
      onSubmit={() => void submitForm()}
      onRetry={() => void submitForm()}
      onEditRequest={handleResetDraft}
      onResetDraft={handleResetDraft}
    />
  )
}
