'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { gradeUpdateReasons } from '@app/zod-schemas/academic'
import type { GradeUpdateReason } from '@app/types'
import { Button, Field, Select, Textarea, UaDialog } from '@/components/ua'

export interface ReasonResult {
  reason: GradeUpdateReason
  note: string
}

/** Changing a grade that was already given asks why; the answer goes into its history. */
export function ReasonModal({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (result: ReasonResult) => void
}) {
  const t = useTranslations('classroom.reason')
  const common = useTranslations('common')
  const [reason, setReason] = useState<GradeUpdateReason>('CORRECTION')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (open) {
      setReason('CORRECTION')
      setNote('')
    }
  }, [open])

  return (
    <UaDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('title')}
      description={t('description')}
      closeLabel={common('close')}
      size="sm"
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>{t('cancel')}</Button>
          <Button tone="primary" onClick={() => onConfirm({ reason, note })}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="ua-form-grid">
        <Field label={t('reason')}>
          <Select value={reason} onChange={(e) => setReason(e.target.value as GradeUpdateReason)}>
            {gradeUpdateReasons.map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('note')} optional={common('optional')}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('notePlaceholder')} rows={3} />
        </Field>
      </div>
    </UaDialog>
  )
}
