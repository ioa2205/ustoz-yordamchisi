'use client'

import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslations } from 'next-intl'
import { createClassroomSchema, type CreateClassroomInput } from '@app/zod-schemas/academic'
import {
  AppButton,
  AppFormField,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  toast,
} from '@app/ui'
import { useCreateClassroom } from './hooks'
import { applyServerValidationErrors } from '@/lib/query/apply-server-validation'

export function CreateClassroomDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('classroom.create')
  const router = useRouter()
  const create = useCreateClassroom()

  const form = useForm<CreateClassroomInput>({
    resolver: zodResolver(createClassroomSchema),
    defaultValues: { name: '', subject: '', gradeLevel: '', academicYear: '' },
  })

  async function onSubmit(values: CreateClassroomInput) {
    try {
      const created = await create.mutateAsync({
        name: values.name,
        subject: values.subject,
        gradeLevel: values.gradeLevel || undefined,
        academicYear: values.academicYear || undefined,
      })
      onOpenChange(false)
      form.reset()
      if (created?.id) router.push(`/classrooms/${created.id}`)
    } catch (err) {
      if (!applyServerValidationErrors(form, err)) {
        toast.error(err instanceof Error ? err.message : t('title'))
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <AppFormField
            id="cls-name"
            label={t('name')}
            required
            error={form.formState.errors.name?.message}
          >
            <Input id="cls-name" placeholder={t('namePlaceholder')} {...form.register('name')} />
          </AppFormField>
          <AppFormField
            id="cls-subject"
            label={t('subject')}
            required
            error={form.formState.errors.subject?.message}
          >
            <Input
              id="cls-subject"
              placeholder={t('subjectPlaceholder')}
              {...form.register('subject')}
            />
          </AppFormField>
          <div className="grid grid-cols-2 gap-3">
            <AppFormField
              id="cls-grade"
              label={t('gradeLevel')}
              error={form.formState.errors.gradeLevel?.message}
            >
              <Input
                id="cls-grade"
                placeholder={t('gradeLevelPlaceholder')}
                {...form.register('gradeLevel')}
              />
            </AppFormField>
            <AppFormField
              id="cls-year"
              label={t('academicYear')}
              error={form.formState.errors.academicYear?.message}
            >
              <Input
                id="cls-year"
                placeholder={t('academicYearPlaceholder')}
                {...form.register('academicYear')}
              />
            </AppFormField>
          </div>
          <DialogFooter>
            <AppButton
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={create.isPending}
            >
              {t('cancel')}
            </AppButton>
            <AppButton type="submit" disabled={create.isPending}>
              {create.isPending ? t('creating') : t('submit')}
            </AppButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
