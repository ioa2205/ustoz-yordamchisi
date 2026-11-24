'use client'

import '@/styles/desk-students.css'
import { useState } from 'react'
import type {
  CommunicationLog,
  LearningGoal,
  LearningGoalStatus,
  StudentNote,
  StudentNoteCategory,
} from '@app/types'
import { toast } from '@app/ui'
import {
  PREVIEW_PROFILE_ATTENDANCE,
  PREVIEW_PROFILE_CLASSROOM,
  PREVIEW_PROFILE_COMMUNICATION,
  PREVIEW_PROFILE_GOALS,
  PREVIEW_PROFILE_INTERVENTIONS,
  PREVIEW_PROFILE_NOTES,
  PREVIEW_PROFILE_RESULTS,
  PREVIEW_PROFILE_RISK,
  PREVIEW_PROFILE_STANDARDS,
  PREVIEW_PROFILE_STUDENT,
  type StudentProfilePreviewState,
} from '@/surfaces/students/profile/fixtures'
import type { GoalFormPayload } from '@/surfaces/students/profile/parts/GoalDialog'
import type { LogContactPayload } from '@/surfaces/students/profile/parts/LogContactDialog'
import { StudentProfileContent } from '@/surfaces/students/profile/StudentProfileContent'

export function StudentProfilePreview({ state }: { state: StudentProfilePreviewState }) {
  const isEmpty = state === 'empty'
  const [notes, setNotes] = useState<StudentNote[]>(() =>
    isEmpty ? [] : PREVIEW_PROFILE_NOTES,
  )
  const [goals, setGoals] = useState<LearningGoal[]>(() =>
    isEmpty ? [] : PREVIEW_PROFILE_GOALS,
  )
  const [communication, setCommunication] = useState<CommunicationLog[]>(() =>
    isEmpty ? [] : PREVIEW_PROFILE_COMMUNICATION,
  )
  const [goalOpen, setGoalOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)

  function onAddNote(category: StudentNoteCategory, body: string) {
    setNotes((prev) => [
      {
        id: `note-${Date.now()}`,
        classroomId: PREVIEW_PROFILE_CLASSROOM.id,
        studentId: PREVIEW_PROFILE_STUDENT.id,
        category,
        body,
        isPrivate: true,
        createdAt: '2026-11-24T09:30:00.000Z',
        updatedAt: '2026-11-24T09:30:00.000Z',
      },
      ...prev,
    ])
    toast.success('Note saved (preview)')
  }

  function onCreateGoal(payload: GoalFormPayload) {
    setGoals((prev) => [
      {
        id: `goal-${Date.now()}`,
        studentId: PREVIEW_PROFILE_STUDENT.id,
        classroomId: PREVIEW_PROFILE_CLASSROOM.id,
        title: payload.title,
        description: payload.description,
        targetMetric: null,
        targetValue: null,
        progressPercentage: payload.progressPercentage,
        status: 'ACTIVE',
        milestones: [],
        dueAt: payload.dueAt,
        createdAt: '2026-11-24T09:30:00.000Z',
        updatedAt: '2026-11-24T09:30:00.000Z',
      },
      ...prev,
    ])
    setGoalOpen(false)
    toast.success('Goal added (preview)')
  }

  function onUpdateGoalStatus(goalId: string, status: LearningGoalStatus) {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              status,
              progressPercentage: status === 'ACHIEVED' ? 100 : g.progressPercentage,
            }
          : g,
      ),
    )
    toast.success('Goal updated (preview)')
  }

  function onLogContact(payload: LogContactPayload) {
    setCommunication((prev) => [
      {
        id: `comm-${Date.now()}`,
        classroomId: PREVIEW_PROFILE_CLASSROOM.id,
        studentId: PREVIEW_PROFILE_STUDENT.id,
        channel: payload.channel,
        subject: payload.subject,
        body: payload.body,
        actionItems: payload.actionItems,
        occurredAt: '2026-11-24T09:30:00.000Z',
        createdAt: '2026-11-24T09:30:00.000Z',
        updatedAt: '2026-11-24T09:30:00.000Z',
      },
      ...prev,
    ])
    setContactOpen(false)
    toast.success('Contact logged (preview)')
  }

  return (
    <StudentProfileContent
      status="ready"
      student={PREVIEW_PROFILE_STUDENT}
      classroom={isEmpty ? null : PREVIEW_PROFILE_CLASSROOM}
      classId={isEmpty ? undefined : PREVIEW_PROFILE_CLASSROOM.id}
      lookingUpClass={false}
      riskLevel={isEmpty ? undefined : PREVIEW_PROFILE_RISK}
      results={isEmpty ? [] : PREVIEW_PROFILE_RESULTS}
      resultsLoading={false}
      attendance={isEmpty ? [] : PREVIEW_PROFILE_ATTENDANCE}
      attendanceLoading={false}
      standards={isEmpty ? [] : PREVIEW_PROFILE_STANDARDS}
      interventions={isEmpty ? [] : PREVIEW_PROFILE_INTERVENTIONS}
      interventionsLoading={false}
      goals={goals}
      goalsLoading={false}
      notes={notes}
      notesLoading={false}
      communication={communication}
      communicationLoading={false}
      onRetry={() => {}}
      suggestBusy={false}
      suggestFailed={false}
      onSuggestSupport={() => toast.success('Support suggestion queued (preview)')}
      onRetrySuggest={() => {}}
      addingNote={false}
      onAddNote={onAddNote}
      onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
      goalOpen={goalOpen}
      onGoalOpenChange={setGoalOpen}
      savingGoal={false}
      onCreateGoal={onCreateGoal}
      onUpdateGoalStatus={onUpdateGoalStatus}
      contactOpen={contactOpen}
      onContactOpenChange={setContactOpen}
      savingContact={false}
      onLogContact={onLogContact}
    />
  )
}
