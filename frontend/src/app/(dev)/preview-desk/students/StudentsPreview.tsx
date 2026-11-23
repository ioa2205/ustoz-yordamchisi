'use client'

import '@/styles/desk-classes.css'
import '@/styles/desk-students.css'
import { useEffect, useMemo, useState } from 'react'
import { toast } from '@app/ui'
import type { StudentNote } from '@app/types'
import { PREVIEW_CLASSROOMS } from '@/surfaces/classes/fixtures'
import { ClassFrameChrome } from '@/surfaces/classes/frame/ClassFrameChrome'
import {
  PREVIEW_DRAWER_NOTES,
  PREVIEW_ENRICHED_STUDENTS,
  previewDrawerFor,
  type StudentsPreviewState,
} from '@/surfaces/students/fixtures'
import { StudentsContent } from '@/surfaces/students/StudentsContent'
import { sortStudents, type StudentSort } from '@/surfaces/students/students-model'

export function StudentsPreview({ state }: { state: StudentsPreviewState }) {
  const classroom = PREVIEW_CLASSROOMS[0]!
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<StudentSort>('name')
  const [selectedId, setSelectedId] = useState<string | null>(
    state === 'drawer' ? 'stu-3' : null,
  )
  const [notes, setNotes] = useState<StudentNote[]>(PREVIEW_DRAWER_NOTES)
  const [isPhone, setIsPhone] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 759px)')
    const apply = () => setIsPhone(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const rows = useMemo(() => {
    if (state === 'empty') return []
    const q = search.trim().toLowerCase()
    const filtered = q
      ? PREVIEW_ENRICHED_STUDENTS.filter((item) =>
          item.student.fullName.toLowerCase().includes(q),
        )
      : PREVIEW_ENRICHED_STUDENTS
    return sortStudents(filtered, sort)
  }, [state, search, sort])

  const drawerData = previewDrawerFor(selectedId, notes)

  return (
    <ClassFrameChrome
      classroomId={classroom.id}
      classroom={classroom}
      studentCount={state === 'empty' ? 0 : rows.length}
      classes={PREVIEW_CLASSROOMS}
      pathname={`/app/classes/${classroom.id}/students`}
      todayKey="2026-11-23"
      status="ready"
      onRetry={() => {}}
      onEdit={() => toast.info('Edit class (preview)')}
      onArchiveToggle={() => toast.info('Archive toggled (preview)')}
      onDelete={() => toast.info('Delete requested (preview)')}
    >
      <StudentsContent
        classroomId={classroom.id}
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
        status="ready"
        rows={rows}
        hasMore={false}
        loadingMore={false}
        onLoadMore={() => {}}
        onRetry={() => {}}
        onOpenAdd={() => toast.info('Add student dialog (preview)')}
        onOpenBulk={() => toast.info('Bulk add dialog (preview)')}
        onRemoveStudent={(item) =>
          toast.info(`Remove ${item.student.fullName} (preview)`)
        }
        selectedStudentId={selectedId}
        onSelectStudent={setSelectedId}
        drawerData={drawerData}
        isPhone={isPhone}
        addingNote={false}
        onAddNote={(body) => {
          setNotes((prev) => [
            {
              id: `note-${Date.now()}`,
              classroomId: classroom.id,
              studentId: selectedId ?? 'stu-3',
              category: 'GENERAL',
              body,
              isPrivate: true,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...prev,
          ])
        }}
      />
    </ClassFrameChrome>
  )
}
