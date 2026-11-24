'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { gradeUpdateReasons } from '@app/zod-schemas/academic'
import type { GradeUpdateReason } from '@app/types'
import { Button, Dialog, Field, Select, Textarea } from '@/components/desk'

export interface ReasonDialogResult {
  reason: GradeUpdateReason
  note: string
}

export function ReasonDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (result: ReasonDialogResult) => void
}) {
  const t = useTranslations('app')
  const [reason, setReason] = useState<GradeUpdateReason>('CORRECTION')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setReason('CORRECTION')
    setNote('')
  }, [open])

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={t('journal.reason.title')}
      description={t('journal.reason.description')}
      closeLabel={t('kit.close')}
      footer={
        <>
          <Button type="button" tone="quiet" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            tone="primary"
            onClick={() => onConfirm({ reason, note })}
          >
            {t('journal.reason.save')}
          </Button>
        </>
      }
    >
      <div className="yd-j-form">
        <Field label={t('journal.reason.reason')}>
          <Select
            value={reason}
            onChange={(e) => setReason(e.target.value as GradeUpdateReason)}
          >
            {gradeUpdateReasons.map((value) => (
              <option key={value} value={value}>
                {t(`journal.reason.${value}`)}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t('journal.reason.note')}
          optional={t('journal.reason.optional')}
        >
          <Textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('journal.reason.notePlaceholder')}
          />
        </Field>
      </div>
    </Dialog>
  )
}
