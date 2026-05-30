'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { assignmentTypes } from '@app/zod-schemas/academic'
import type { Assignment, AssignmentType } from '@app/types'
import {
  AppButton,
  AppFormField,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@app/ui'
import { useCreateAssignment, useUpdateAssignment } from './hooks'
import { useGradeCategories } from '@/features/grades/hooks'

const NO_CATEGORY = '__none__'

export function AssignmentDialog({
  classroomId,
  open,
  onOpenChange,
  assignment,
  onSaved,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  assignment?: Assignment | undefined
  onSaved?: ((a: Assignment) => void) | undefined
}) {
  const t = useTranslations('classroom.assignmentDialog')
  const tType = useTranslations('classroom.assignmentType')
  const create = useCreateAssignment(classroomId)
  const update = useUpdateAssignment(classroomId)
  const categories = useGradeCategories(classroomId)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<AssignmentType>('HOMEWORK')
  const [maxScore, setMaxScore] = useState('100')
  const [categoryId, setCategoryId] = useState<string>(NO_CATEGORY)
  const [dueAt, setDueAt] = useState('')
  const [isPublished, setIsPublished] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle(assignment?.title ?? '')
    setType((assignment?.type as AssignmentType) ?? 'HOMEWORK')
    setMaxScore(String(assignment?.maxScore ?? 100))
    setCategoryId(assignment?.categoryId ?? NO_CATEGORY)
    setDueAt(assignment?.dueAt ? assignment.dueAt.slice(0, 10) : '')
    setIsPublished(Boolean(assignment?.isPublished))
  }, [open, assignment])

  const busy = create.isPending || update.isPending

  async function submit() {
    if (!title.trim()) return
    const body: Record<string, unknown> = {
      title: title.trim(),
      type,
      maxScore: Number(maxScore) || 100,
      isPublished,
      categoryId: categoryId === NO_CATEGORY ? undefined : categoryId,
      dueAt: dueAt ? new Date(`${dueAt}T00:00:00.000Z`).toISOString() : undefined,
    }
    try {
      const saved = assignment
        ? await update.mutateAsync({ id: assignment.id, body })
        : await create.mutateAsync(body)
      onOpenChange(false)
      if (saved && onSaved) onSaved(saved)
    } catch {
      /* surfaced by global toast */
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{assignment ? t('editTitle') : t('createTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <AppFormField id="asg-title" label={t('title')} required>
            <Input id="asg-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </AppFormField>
          <div className="grid grid-cols-2 gap-3">
            <AppFormField id="asg-type" label={t('type')}>
              <Select value={type} onValueChange={(v) => setType(v as AssignmentType)}>
                <SelectTrigger id="asg-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {assignmentTypes.map((ty) => (
                    <SelectItem key={ty} value={ty}>
                      {tType(ty)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </AppFormField>
            <AppFormField id="asg-max" label={t('maxScore')}>
              <Input
                id="asg-max"
                type="number"
                min={1}
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
              />
            </AppFormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <AppFormField id="asg-cat" label={t('category')}>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger id="asg-cat">
                  <SelectValue placeholder={t('none')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CATEGORY}>{t('none')}</SelectItem>
                  {(categories.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </AppFormField>
            <AppFormField id="asg-due" label={t('dueAt')}>
              <Input
                id="asg-due"
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </AppFormField>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="asg-pub" checked={isPublished} onCheckedChange={setIsPublished} />
            <Label htmlFor="asg-pub" className="text-sm">
              {t('published')}
            </Label>
          </div>
        </div>
        <DialogFooter>
          <AppButton variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t('cancel')}
          </AppButton>
          <AppButton onClick={submit} disabled={busy || !title.trim()}>
            {t('save')}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
