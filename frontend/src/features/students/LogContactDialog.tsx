'use client'

import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { communicationChannels } from '@app/zod-schemas/academic'
import type { CommunicationChannel } from '@app/types'
import { Button, Field, Input, Segmented, Textarea, UaDialog } from '@/components/ua'
import { useCreateCommunicationLog } from './hooks'

/** Record a conversation with home: how, about what, and what comes next. */
export function LogContactDialog({
  studentId,
  classroomId,
  open,
  onOpenChange,
}: {
  studentId: string
  classroomId?: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('classroom.profile.contact')
  const common = useTranslations('common')
  const create = useCreateCommunicationLog(studentId)
  const [channel, setChannel] = useState<CommunicationChannel>('PHONE')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [actionItems, setActionItems] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!body.trim()) {
      setError(t('bodyRequired'))
      return
    }
    try {
      await create.mutateAsync({
        studentId,
        classroomId: classroomId ?? undefined,
        channel,
        subject: subject.trim() || undefined,
        body: body.trim(),
        actionItems: actionItems
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      })
      setSubject('')
      setBody('')
      setActionItems('')
      onOpenChange(false)
    } catch {
      /* the global handler says what went wrong */
    }
  }

  return (
    <UaDialog open={open} onOpenChange={onOpenChange} title={t('title')} closeLabel={common('close')}>
      <form className="ua-form" onSubmit={onSubmit} noValidate>
        <div className="ua-form-grid">
          <div className="ua-field">
            <span className="ua-label">
              {t('channel')}
            </span>
            <Segmented
              label={t('channel')}
              value={channel}
              onChange={setChannel}
              fill
              options={communicationChannels.map((value) => ({ value, label: t(value) }))}
            />
          </div>
          <Field label={t('subject')} optional={common('optional')}>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
          </Field>
          <Field label={t('body')} error={error}>
            <Textarea
              rows={4}
              value={body}
              onChange={(e) => {
                setBody(e.target.value)
                setError(undefined)
              }}
            />
          </Field>
          <Field label={t('actionItems')} hint={t('actionItemsHint')} optional={common('optional')}>
            <Textarea rows={2} value={actionItems} onChange={(e) => setActionItems(e.target.value)} />
          </Field>
        </div>
        <div className="ua-form-actions">
          <Button onClick={() => onOpenChange(false)} disabled={create.isPending}>
            {t('cancel')}
          </Button>
          <Button tone="primary" type="submit" busy={create.isPending} disabled={create.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
    </UaDialog>
  )
}
