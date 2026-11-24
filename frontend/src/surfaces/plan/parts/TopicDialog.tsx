'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { SyllabusTopic } from '@app/types'
import { Button, Dialog, Field, Input, Textarea } from '@/components/desk'

export interface TopicFormPayload {
  title: string
  description: string | null
}

export function TopicDialog({
  open,
  onOpenChange,
  topic,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  topic?: SyllabusTopic | null | undefined
  saving: boolean
  onSubmit: (payload: TopicFormPayload) => Promise<void> | void
}) {
  const t = useTranslations('app')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [titleError, setTitleError] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!open) return
    setTitle(topic?.title ?? '')
    setDescription(topic?.description ?? '')
    setTitleError(undefined)
  }, [open, topic])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setTitleError(t('plan.dialogs.topicDialog.titleRequired'))
      return
    }
    const descTrimmed = description.trim()
    await onSubmit({
      title: trimmed,
      description: descTrimmed || null,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={
        topic
          ? t('plan.dialogs.topicDialog.editTitle')
          : t('plan.dialogs.topicDialog.createTitle')
      }
      closeLabel={t('common.close')}
    >
      <form className="yd-plan-form" onSubmit={handleSubmit} noValidate>
        <Field label={t('plan.dialogs.topicDialog.title')} error={titleError}>
          <Input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (titleError) setTitleError(undefined)
            }}
            placeholder={t('plan.dialogs.topicDialog.titlePlaceholder')}
            maxLength={200}
            autoFocus
          />
        </Field>
        <Field
          label={t('plan.dialogs.topicDialog.description')}
          optional={t('plan.states.optional')}
        >
          <Textarea
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('plan.dialogs.topicDialog.descriptionPlaceholder')}
            maxLength={2000}
          />
        </Field>
        <div className="yd-plan-form-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" tone="primary" loading={saving} disabled={saving}>
            {t('plan.dialogs.topicDialog.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
