'use client'

import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { Button, Dialog, Field, Input } from '@/components/desk'
import { useCreateStudent } from '@/features/students/hooks'
import { qk } from '@/lib/query/keys'

export function AddStudentDialog({
  classroomId,
  open,
  onOpenChange,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('app')
  const queryClient = useQueryClient()
  const create = useCreateStudent(classroomId)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [parent, setParent] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)

  function reset() {
    setFullName('')
    setEmail('')
    setParent('')
    setError(undefined)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const name = fullName.trim()
    if (!name) {
      setError(t('students.addDialog.nameRequired'))
      return
    }
    const contact = parent.trim()
    try {
      await create.mutateAsync({
        fullName: name,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(contact
          ? contact.includes('@')
            ? { parentEmail: contact }
            : { parentPhoneE164: contact }
          : {}),
      })
      void queryClient.invalidateQueries({ queryKey: qk.classrooms.dashboard(classroomId) })
      void queryClient.invalidateQueries({ queryKey: ['classrooms', 'list'] })
      toast.success(t('students.addDialog.addedToast'))
      reset()
      onOpenChange(false)
    } catch {
      /* Global API handler surfaces the error toast */
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
      title={t('students.addDialog.title')}
      closeLabel={t('common.close')}
    >
      <form className="yd-student-form" onSubmit={onSubmit} noValidate>
        <Field label={t('students.addDialog.fullName')} error={error}>
          <Input
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value)
              setError(undefined)
            }}
            autoComplete="off"
            maxLength={120}
            autoFocus
          />
        </Field>
        <Field label={t('students.addDialog.email')}>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label={t('students.addDialog.parent')}>
          <Input
            value={parent}
            onChange={(event) => setParent(event.target.value)}
            placeholder={t('students.addDialog.parentPlaceholder')}
            autoComplete="off"
          />
        </Field>

        <div className="yd-student-form-foot">
          <Button
            tone="quiet"
            onClick={() => onOpenChange(false)}
            disabled={create.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button
            tone="primary"
            type="submit"
            loading={create.isPending}
            disabled={create.isPending}
          >
            {t('students.addDialog.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
