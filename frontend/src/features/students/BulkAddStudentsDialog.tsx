'use client'

import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Upload } from 'lucide-react'
import {
  AppButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Textarea,
  toast,
} from '@app/ui'
import { useBulkCreateStudents } from './hooks'
import { useJob } from '@/lib/jobs/useJob'

interface ParsedStudent {
  fullName: string
  email?: string
  parentEmail?: string
}

/** Parse pasted text / CSV: one student per line, optional `,email,parentEmail`. */
function parseStudents(text: string): ParsedStudent[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [fullName, email, parentEmail] = line.split(',').map((p) => p.trim())
      const out: ParsedStudent = { fullName: fullName ?? '' }
      if (email) out.email = email
      if (parentEmail) out.parentEmail = parentEmail
      return out
    })
    .filter((s) => s.fullName.length > 0)
}

export function BulkAddStudentsDialog({
  classroomId,
  open,
  onOpenChange,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('classroom.roster')
  const queryClient = useQueryClient()
  const bulk = useBulkCreateStudents(classroomId)
  const [text, setText] = useState('')
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const job = useJob(jobId)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (job?.status === 'completed') {
      void queryClient.invalidateQueries({ queryKey: ['students', 'list', classroomId] })
      toast.success(t('importQueued'))
      setJobId(undefined)
      setText('')
      onOpenChange(false)
    } else if (job?.status === 'failed') {
      setJobId(undefined)
    }
  }, [job?.status, classroomId, queryClient, onOpenChange, t])

  async function submit() {
    const students = parseStudents(text)
    if (students.length === 0) return
    try {
      const res = await bulk.mutateAsync({ classroomId, students })
      setJobId(res.jobId)
      toast.success(t('addedCount', { count: students.length }))
    } catch {
      /* surfaced by global toast */
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const content = await file.text()
    setText((prev) => (prev ? `${prev}\n${content}` : content))
    if (fileRef.current) fileRef.current.value = ''
  }

  const busy = bulk.isPending || job?.status === 'active' || job?.status === 'queued'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('bulkTitle')}</DialogTitle>
          <DialogDescription>{t('bulkDescription')}</DialogDescription>
        </DialogHeader>
        <Textarea
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('bulkPlaceholder')}
        />
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={onFile}
        />
        <DialogFooter className="sm:justify-between">
          <AppButton type="button" variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="mr-1.5 h-4 w-4" />
            {t('csvUpload')}
          </AppButton>
          <AppButton onClick={submit} disabled={busy || parseStudents(text).length === 0}>
            {busy ? t('importing') : t('bulkSubmit')}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
