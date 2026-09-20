'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { ProfileResponse } from '@app/zod-schemas/users'
import { Button, Field, Initials, Input, SaveState, Textarea, type SaveStatus } from '@/components/ua'
import { useMe } from '@/features/users/hooks/useMe'
import { useProfile, useUpdateProfile } from '@/features/users/hooks/useProfile'

interface Values {
  fullName: string
  school: string
  subject: string
  experience: string
  bio: string
}

function fromProfile(profile: ProfileResponse | undefined, fallbackName: string): Values {
  return {
    fullName: profile?.fullName || fallbackName,
    school: profile?.schoolName ?? '',
    subject: profile?.subject ?? '',
    experience: profile?.experienceYears != null ? String(profile.experienceYears) : '',
    bio: profile?.bio ?? '',
  }
}

const same = (a: Values, b: Values) =>
  (Object.keys(a) as Array<keyof Values>).every((key) => a[key].trim() === b[key].trim())

/**
 * The teacher's profile: who they are and where they teach. Saving is enabled
 * once something changed, sends only the profile fields (blank ones clear to
 * `null`), and says "Saqlandi" when it lands.
 */
export function ProfileSettingsForm({ initialName }: { initialName: string }) {
  const t = useTranslations('settings.profile')
  const common = useTranslations('common')
  const { data } = useProfile()
  // The OpenAPI stub types this loosely; the backend returns the flat profile.
  const profile = data as unknown as ProfileResponse | undefined
  const me = useMe()
  const update = useUpdateProfile()

  const [baseline, setBaseline] = useState<Values>(() => fromProfile(undefined, initialName))
  const [values, setValues] = useState<Values>(baseline)
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({})
  const seeded = useRef(false)

  // Take the server's copy once it arrives, unless the teacher already typed.
  useEffect(() => {
    if (!profile || seeded.current) return
    seeded.current = true
    const next = fromProfile(profile, initialName)
    setBaseline(next)
    setValues((current) => (same(current, baseline) ? next : current))
  }, [profile, initialName, baseline])

  const dirty = !same(values, baseline)
  const set = (key: keyof Values) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const name = values.fullName.trim()
    const exp = values.experience.trim()
    const years = exp === '' ? null : Number(exp)
    const nextErrors: typeof errors = {}
    if (!name) nextErrors.fullName = t('nameRequired')
    if (years !== null && !(Number.isInteger(years) && years >= 0 && years <= 80)) {
      nextErrors.experience = t('experienceInvalid')
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const saved = await update
      .mutateAsync({
        fullName: name,
        schoolName: values.school.trim() || null,
        subject: values.subject.trim() || null,
        experienceYears: years,
        bio: values.bio.trim() || null,
      })
      .catch(() => null)
    if (!saved) return
    const next = fromProfile(saved as unknown as ProfileResponse, name)
    setBaseline(next)
    setValues(next)
  }

  const status: SaveStatus = update.isPending
    ? 'saving'
    : update.isError
      ? 'failed'
      : update.isSuccess && !dirty
        ? 'saved'
        : 'idle'

  const displayName = values.fullName.trim() || baseline.fullName || initialName
  const email = me.data?.user.email

  return (
    <form className="ua-card ua-form ua-in" onSubmit={onSubmit} noValidate>
      <div className="ua-ident">
        <Initials name={displayName} size="lg" />
        <div>
          <h2 className="ua-card-title">{displayName}</h2>
          {email ? <p className="ua-card-sub">{email}</p> : null}
        </div>
      </div>

      <div className="ua-form-grid" data-cols="2">
        <Field label={t('fullName')} error={errors.fullName}>
          <Input
            value={values.fullName}
            onChange={(e) => set('fullName')(e.target.value)}
            autoComplete="name"
            maxLength={120}
            required
          />
        </Field>
        <Field label={t('school')} optional={common('optional')}>
          <Input
            value={values.school}
            onChange={(e) => set('school')(e.target.value)}
            placeholder={t('schoolPlaceholder')}
            autoComplete="organization"
            maxLength={200}
          />
        </Field>
        <Field label={t('subject')} optional={common('optional')}>
          <Input
            value={values.subject}
            onChange={(e) => set('subject')(e.target.value)}
            placeholder={t('subjectPlaceholder')}
            maxLength={120}
          />
        </Field>
        <Field label={t('experienceYears')} optional={common('optional')} error={errors.experience}>
          <Input
            type="number"
            min={0}
            max={80}
            inputMode="numeric"
            value={values.experience}
            onChange={(e) => set('experience')(e.target.value)}
          />
        </Field>
        <Field label={t('bio')} optional={common('optional')} className="ua-span-all">
          <Textarea
            value={values.bio}
            onChange={(e) => set('bio')(e.target.value)}
            placeholder={t('bioPlaceholder')}
            maxLength={1000}
            rows={4}
          />
        </Field>
      </div>

      <div className="ua-form-actions">
        <SaveState
          status={status}
          labels={{ saving: common('saving'), saved: common('saved'), failed: common('saveFailed') }}
        />
        <Button tone="primary" type="submit" disabled={!dirty || update.isPending} busy={update.isPending}>
          {t('save')}
        </Button>
      </div>
    </form>
  )
}
