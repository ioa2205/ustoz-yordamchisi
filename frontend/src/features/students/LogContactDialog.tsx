'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { communicationChannels } from '@app/zod-schemas/academic'
import type { CommunicationChannel } from '@app/types'
import {
  AppButton,
  AppFormField,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@app/ui'
import { useCreateCommunicationLog } from './hooks'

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
  const create = useCreateCommunicationLog(studentId)
  const [channel, setChannel] = useState<CommunicationChannel>('EMAIL')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [actionItems, setActionItems] = useState('')

  async function submit() {
    if (!body.trim()) return
    try {
      await create.mutateAsync({
        studentId,
        classroomId: classroomId ?? undefined,
        channel,
        subject: subject.trim() || undefined,
        body: body.trim(),
        actionItems: actionItems
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      })
      setSubject('')
      setBody('')
      setActionItems('')
      onOpenChange(false)
    } catch {
      /* global toast */
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <AppFormField id="ch" label={t('channel')}>
            <Select value={channel} onValueChange={(v) => setChannel(v as CommunicationChannel)}>
              <SelectTrigger id="ch">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {communicationChannels.map((c) => (
                  <SelectItem key={c} value={c}>
                    {t(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </AppFormField>
          <AppFormField id="subj" label={t('subject')}>
            <Input id="subj" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </AppFormField>
          <AppFormField id="body" label={t('body')} required>
            <Textarea id="body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
          </AppFormField>
          <AppFormField id="ai" label={t('actionItems')}>
            <Textarea id="ai" rows={2} value={actionItems} onChange={(e) => setActionItems(e.target.value)} />
          </AppFormField>
        </div>
        <DialogFooter>
          <AppButton variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            {t('cancel')}
          </AppButton>
          <AppButton onClick={submit} disabled={create.isPending || !body.trim()}>
            {t('save')}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
