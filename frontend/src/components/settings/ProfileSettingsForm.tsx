'use client'

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useState,
  type FormEvent,
  type ReactElement,
} from 'react'
import { useTranslations } from 'next-intl'
import type { ProfileResponse } from '@app/zod-schemas/users'
import {
  AppButton,
  Avatar,
  AvatarFallback,
  Button,
  Input,
  Label,
  Textarea,
  toast,
} from '@app/ui'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { useProfile, useUpdateProfile } from '@/features/users/hooks/useProfile'

/**
 * Functional profile editor used in Settings. Onboarding collects a subset of
 * these fields up front; this is the canonical place to view and change them
 * later. Hydrates from the live profile query, then PATCHes only what changed
 * (blank text fields clear to `null`; an empty name is left untouched).
 */
export function ProfileSettingsForm({ initialName }: { initialName: string }) {
  const t = useTranslations('settings')
  const common = useTranslations('common')
  const { data } = useProfile()
  // The OpenAPI stub types this loosely; the backend returns the flat profile.
  const profile = data as unknown as ProfileResponse | undefined
  const update = useUpdateProfile()

  const [fullName, setFullName] = useState(initialName)
  const [school, setSchool] = useState('')
  const [subject, setSubject] = useState('')
  const [experience, setExperience] = useState('')
  const [bio, setBio] = useState('')

  useEffect(() => {
    if (!profile) return
    setFullName(profile.fullName || initialName)
    setSchool(profile.schoolName ?? '')
    setSubject(profile.subject ?? '')
    setExperience(profile.experienceYears != null ? String(profile.experienceYears) : '')
    setBio(profile.bio ?? '')
  }, [profile, initialName])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const patch: Record<string, unknown> = {
      schoolName: school.trim() || null,
      subject: subject.trim() || null,
      bio: bio.trim() || null,
    }
    const name = fullName.trim()
    if (name) patch.fullName = name
    const exp = experience.trim()
    if (exp === '') {
      patch.experienceYears = null
    } else {
      const years = Number.parseInt(exp, 10)
      if (Number.isFinite(years)) patch.experienceYears = years
    }

    try {
      await update.mutateAsync(patch)
      toast.success(t('saveSuccess'))
    } catch {
      toast.error(t('saveError'))
    }
  }

  const initials = (fullName || initialName).slice(0, 2).toUpperCase() || 'UY'

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <SettingsCard>
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <Avatar className="size-20 ring-1 ring-border">
            <AvatarFallback className="bg-accent-100 text-xl font-medium text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="space-y-2">
            <Button type="button" variant="outline" disabled>
              {t('uploadAvatar')}
            </Button>
            <p className="text-xs text-muted-foreground">{t('avatarHint')}</p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title={t('profileDetails')}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('fullName')}>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              maxLength={120}
            />
          </Field>
          <Field label={t('school')}>
            <Input
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="School name"
              maxLength={200}
            />
          </Field>
          <Field label={t('subject')}>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Mathematics"
              maxLength={120}
            />
          </Field>
          <Field label={t('experienceYears')}>
            <Input
              type="number"
              min={0}
              max={80}
              inputMode="numeric"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            />
          </Field>
          <Field label={t('bio')} className="sm:col-span-2">
            <Textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short teaching bio"
              maxLength={1000}
            />
          </Field>
          <div className="flex justify-end sm:col-span-2">
            <AppButton type="submit" disabled={update.isPending}>
              {update.isPending ? t('saving') : common('save')}
            </AppButton>
          </div>
        </div>
      </SettingsCard>
    </form>
  )
}

function Field({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  // Associate the label with the control so it has an accessible name (axe
  // `label` rule). The control is passed as children, so clone it to inject the
  // generated id that the label's htmlFor points at.
  const id = useId()
  return (
    <div className={className ? `space-y-2 ${className}` : 'space-y-2'}>
      <Label htmlFor={id}>{label}</Label>
      {isValidElement(children)
        ? cloneElement(children as ReactElement<{ id?: string }>, { id })
        : children}
    </div>
  )
}
