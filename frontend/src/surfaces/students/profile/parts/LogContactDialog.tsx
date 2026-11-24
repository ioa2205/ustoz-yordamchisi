'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { communicationChannels } from '@app/zod-schemas/academic'
import type { CommunicationChannel } from '@app/types'
import {
  Button,
  Dialog,
  Field,
  Input,
  Segmented,
  Textarea,
} from '@/components/desk'

export interface LogContactPayload {
  channel: CommunicationChannel
  subject: string | null
  body: string
  actionItems: string[]
}

export function LogContactDialog({
  open,
  onOpenChange,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  saving: boolean
  onSubmit: (payload: LogContactPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [channel, setChannel] = useState<CommunicationChannel>('PHONE')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [actionItems, setActionItems] = useState('')
  const [bodyError, setBodyError] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!open) return
    setChannel('PHONE')
    setSubject('')
    setBody('')
    setActionItems('')
    setBodyError(undefined)
  }, [open])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!body.trim()) {
      setBodyError(t('students.profile.contactDialog.bodyRequired'))
      return
    }
    await onSubmit({
      channel,
      subject: subject.trim() || null,
      body: body.trim(),
      actionItems: actionItems
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('students.profile.contactDialog.title')}
      closeLabel={t('common.close')}
    >
      <form className="yd-profile-dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="yd-field">
          <span className="yd-label">{t('students.profile.contactDialog.channel')}</span>
          <Segmented
            label={t('students.profile.contactDialog.channel')}
            value={channel}
            onChange={setChannel}
            fill
            options={communicationChannels.map((value) => ({
              value,
              label: t(`students.profile.contactDialog.channels.${value}`),
            }))}
          />
        </div>

        <Field
          label={t('students.profile.contactDialog.subject')}
          optional={t('students.profile.optional')}
        >
          <Input
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder={t('students.profile.contactDialog.subjectPlaceholder')}
            maxLength={200}
          />
        </Field>

        <Field
          label={t('students.profile.contactDialog.body')}
          error={bodyError}
        >
          <Textarea
            rows={4}
            value={body}
            onChange={(event) => {
              setBody(event.target.value)
              if (bodyError) setBodyError(undefined)
            }}
            placeholder={t('students.profile.contactDialog.bodyPlaceholder')}
            maxLength={4000}
          />
        </Field>

        <Field
          label={t('students.profile.contactDialog.actionItems')}
          hint={t('students.profile.contactDialog.actionItemsHint')}
          optional={t('students.profile.optional')}
        >
          <Textarea
            rows={2}
            value={actionItems}
            onChange={(event) => setActionItems(event.target.value)}
          />
        </Field>

        <div className="yd-profile-dialog-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={saving} disabled={saving}>
            {t('students.profile.contactDialog.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
