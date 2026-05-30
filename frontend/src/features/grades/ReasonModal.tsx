'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { gradeUpdateReasons } from '@app/zod-schemas/academic'
import type { GradeUpdateReason } from '@app/types'
import {
  AppButton,
  AppFormField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@app/ui'

export interface ReasonResult {
  reason: GradeUpdateReason
  note: string
}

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
  const [reason, setReason] = useState<GradeUpdateReason>('CORRECTION')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (open) {
      setReason('CORRECTION')
      setNote('')
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <AppFormField id="reason-select" label={t('reason')} required>
            <Select value={reason} onValueChange={(v) => setReason(v as GradeUpdateReason)}>
              <SelectTrigger id="reason-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {gradeUpdateReasons.map((r) => (
                  <SelectItem key={r} value={r}>
                    {t(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </AppFormField>
          <AppFormField id="reason-note" label={t('note')}>
            <Textarea
              id="reason-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('notePlaceholder')}
              rows={3}
            />
          </AppFormField>
        </div>
        <DialogFooter>
          <AppButton variant="outline" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </AppButton>
          <AppButton onClick={() => onConfirm({ reason, note })}>{t('save')}</AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
