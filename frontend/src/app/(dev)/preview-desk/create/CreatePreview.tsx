'use client'

import { useState } from 'react'
import { CreateContent } from '@/surfaces/create/CreateContent'
import type { CreateForm } from '@/surfaces/create/create-request'
import { normalizeGrade } from '@/surfaces/create/create-request'
import {
  FIXTURE_CLASSROOMS,
  FIXTURE_SUBJECTS,
  fixtureForState,
  type CreatePreviewState,
} from '@/surfaces/create/fixtures'
import type { DraftingPhase } from '@/surfaces/create/parts/DraftingCard'

export function CreatePreview({ state }: { state: CreatePreviewState }) {
  const seed = fixtureForState(state)
  const [form, setForm] = useState<CreateForm>(seed.form)
  const [phase, setPhase] = useState<DraftingPhase>(seed.phase)

  function handlePatch<K extends keyof CreateForm>(key: K, value: CreateForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    if (key === 'kind' && phase !== 'idle') setPhase('idle')
  }

  function handleClassroomChange(classroomId: string | null) {
    const picked = classroomId ? FIXTURE_CLASSROOMS.find((c) => c.id === classroomId) : undefined
    setForm((current) => ({
      ...current,
      classroomId,
      subject: picked?.subject?.trim() || current.subject,
      grade: normalizeGrade(picked?.gradeLevel) || current.grade,
    }))
  }

  return (
    <CreateContent
      form={form}
      errors={{}}
      classrooms={FIXTURE_CLASSROOMS}
      subjectOptions={FIXTURE_SUBJECTS}
      topics={form.classroomId ? seed.topics : []}
      fromLessonTitle={seed.fromLessonTitle}
      phase={phase}
      progress={seed.progress}
      jobStatus={seed.jobStatus}
      generatedId={seed.generatedId}
      generatedTitle={seed.generatedTitle}
      submitting={false}
      onPatch={handlePatch}
      onClassroomChange={handleClassroomChange}
      onSubmit={() => {
        if (form.kind === 'lesson') setPhase('drafting')
      }}
      onRetry={() => setPhase('drafting')}
      onEditRequest={() => setPhase('idle')}
      onResetDraft={() => setPhase('idle')}
    />
  )
}
