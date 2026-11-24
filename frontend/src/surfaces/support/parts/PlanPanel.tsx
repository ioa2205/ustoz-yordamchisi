'use client'

import { useState, type FormEvent } from 'react'
import { Ban, Check, Play, RotateCcw, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Intervention, InterventionStatus, RiskLevel } from '@app/types'
import {
  Avatar,
  Button,
  Chip,
  LinkButton,
  Note,
  Sheet,
  Textarea,
  type ChipTone,
} from '@/components/desk'
import { routes } from '@/lib/routes'
import { useWhen } from '@/lib/use-when'

const STATUS_TONE: Record<InterventionStatus, ChipTone> = {
  SUGGESTED: 'amber',
  PLANNED: 'neutral',
  IN_PROGRESS: 'sky',
  COMPLETED: 'green',
  CANCELLED: 'neutral',
}

export interface PlanPanelProps {
  classroomId: string
  plan: Intervention | null
  riskLevel?: RiskLevel | undefined
  open: boolean
  isPhone: boolean
  addingNote: boolean
  onClose: () => void
  onMove: (planId: string, status: InterventionStatus) => void
  onAddNote: (planId: string, body: string) => Promise<void> | void
  onDelete: (plan: Intervention) => void
}

export function PlanPanel({
  classroomId,
  plan,
  riskLevel,
  open,
  isPhone,
  addingNote,
  onClose,
  onMove,
  onAddNote,
  onDelete,
}: PlanPanelProps) {
  const t = useTranslations('app')
  const when = useWhen()
  const [noteBody, setNoteBody] = useState('')

  if (!plan) {
    return (
      <Sheet
        open={false}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        title=""
        closeLabel={t('common.close')}
      />
    )
  }

  const studentName = plan.studentName?.trim() || '—'
  const notes = plan.notes ?? []
  const status = plan.status

  async function handleNoteSubmit(event: FormEvent) {
    event.preventDefault()
    if (!plan) return
    const trimmed = noteBody.trim()
    if (!trimmed) return
    await onAddNote(plan.id, trimmed)
    setNoteBody('')
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      side={isPhone ? 'bottom' : 'right'}
      title={plan.title}
      description={t(`support.types.${plan.type}`)}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button
            tone="danger"
            size="sm"
            icon={<Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => onDelete(plan)}
          >
            {t('support.panel.delete')}
          </Button>
          <Button tone="quiet" onClick={onClose}>
            {t('common.close')}
          </Button>
        </>
      }
    >
      <div className="yd-plan-panel-body">
        <div className="yd-plan-panel-student">
          <div className="yd-plan-panel-student-meta">
            <Avatar name={studentName} size="md" />
            <div>
              <div className="yd-plan-card-student-name">{studentName}</div>
              <div className="yd-plan-panel-chips">
                <Chip tone={STATUS_TONE[status]}>
                  {t(`support.status.${status}`)}
                </Chip>
                {riskLevel === 'HIGH' || riskLevel === 'CRITICAL' ? (
                  <Chip tone="amber" dot>
                    {t(`students.risk.${riskLevel}`)}
                  </Chip>
                ) : riskLevel === 'MEDIUM' ? (
                  <Chip tone="neutral">{t(`students.risk.${riskLevel}`)}</Chip>
                ) : null}
              </div>
            </div>
          </div>

          <LinkButton
            tone="quiet"
            size="sm"
            href={routes.student(plan.studentId, { classroomId })}
          >
            {t('support.panel.studentLink')}
          </LinkButton>
        </div>

        {plan.aiRationale ? (
          <Note tone="assistant" title={t('support.panel.evidenceTitle')}>
            {plan.aiRationale}
          </Note>
        ) : null}

        {plan.description ? (
          <section className="yd-plan-panel-section">
            <h3>{t('support.panel.descriptionTitle')}</h3>
            <p className="yd-plan-panel-desc">{plan.description}</p>
          </section>
        ) : null}

        <section className="yd-plan-panel-section">
          <h3>{t('support.panel.actionsTitle')}</h3>
          <div className="yd-plan-panel-actions">
            {status === 'SUGGESTED' ? (
              <>
                <Button
                  tone="primary"
                  size="sm"
                  icon={<Check size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'PLANNED')}
                >
                  {t('support.panel.accept')}
                </Button>
                <Button
                  tone="quiet"
                  size="sm"
                  icon={<Play size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'IN_PROGRESS')}
                >
                  {t('support.panel.start')}
                </Button>
                <Button
                  tone="ghost"
                  size="sm"
                  icon={<Ban size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'CANCELLED')}
                >
                  {t('support.panel.dismiss')}
                </Button>
              </>
            ) : status === 'PLANNED' ? (
              <>
                <Button
                  tone="primary"
                  size="sm"
                  icon={<Play size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'IN_PROGRESS')}
                >
                  {t('support.panel.start')}
                </Button>
                <Button
                  tone="quiet"
                  size="sm"
                  icon={<Check size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'COMPLETED')}
                >
                  {t('support.panel.complete')}
                </Button>
                <Button
                  tone="ghost"
                  size="sm"
                  icon={<Ban size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'CANCELLED')}
                >
                  {t('support.panel.dismiss')}
                </Button>
              </>
            ) : status === 'IN_PROGRESS' ? (
              <>
                <Button
                  tone="primary"
                  size="sm"
                  icon={<Check size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'COMPLETED')}
                >
                  {t('support.panel.complete')}
                </Button>
                <Button
                  tone="ghost"
                  size="sm"
                  icon={<Ban size={15} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onMove(plan.id, 'CANCELLED')}
                >
                  {t('support.panel.dismiss')}
                </Button>
              </>
            ) : (
              <Button
                tone="quiet"
                size="sm"
                icon={<RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => onMove(plan.id, 'PLANNED')}
              >
                {t('support.panel.reopen')}
              </Button>
            )}
          </div>
        </section>

        <section className="yd-plan-panel-section">
          <h3>{t('support.panel.notesTitle')}</h3>
          {notes.length === 0 ? (
            <p className="yd-hint">{t('support.panel.notesEmpty')}</p>
          ) : (
            <ul className="yd-plan-panel-notes">
              {notes.map((note) => (
                <li key={note.id} className="yd-plan-note-item">
                  <p>{note.body}</p>
                  <small>{when(note.createdAt)}</small>
                </li>
              ))}
            </ul>
          )}

          <form className="yd-plan-note-form" onSubmit={handleNoteSubmit}>
            <Textarea
              rows={3}
              value={noteBody}
              onChange={(event) => setNoteBody(event.target.value)}
              placeholder={t('support.panel.notePlaceholder')}
              aria-label={t('support.panel.addNote')}
              maxLength={4000}
            />
            <div className="yd-plan-note-foot">
              <Button
                type="submit"
                size="sm"
                tone="primary"
                loading={addingNote}
                disabled={!noteBody.trim() || addingNote}
              >
                {t('support.panel.addNote')}
              </Button>
            </div>
          </form>
        </section>
      </div>
    </Sheet>
  )
}
