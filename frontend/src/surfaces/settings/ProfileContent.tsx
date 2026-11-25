'use client'

import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import type { ProfileResponse } from '@app/zod-schemas/users'
import { Avatar, Button, Card, Field, Input, SaveState, Textarea, type SaveStatus } from '@/components/desk'

interface Values {
  fullName: string
  school: string
  subject: string
  experience: string
  bio: string
}

type ProfilePatch = Pick<ProfileResponse, 'fullName' | 'schoolName' | 'subject' | 'experienceYears' | 'bio'>
type Errors = Partial<Record<'fullName' | 'experience', string | undefined>>

function fromProfile(profile: ProfileResponse, fallbackName: string): Values {
  return {
    fullName: profile.fullName || fallbackName,
    school: profile.schoolName ?? '',
    subject: profile.subject ?? '',
    experience: profile.experienceYears == null ? '' : String(profile.experienceYears),
    bio: profile.bio ?? '',
  }
}

function sameValues(left: Values, right: Values) {
  return (Object.keys(left) as Array<keyof Values>).every((key) => left[key].trim() === right[key].trim())
}

export function ProfileContent({
  profile,
  initialName,
  email,
  saving,
  failed,
  onSave,
}: {
  profile: ProfileResponse
  initialName: string
  email?: string | undefined
  saving: boolean
  failed: boolean
  onSave: (patch: ProfilePatch) => Promise<ProfileResponse | null>
}) {
  const t = useTranslations('app.settings.profile')
  const common = useTranslations('common')
  const [baseline, setBaseline] = useState(() => fromProfile(profile, initialName))
  const [values, setValues] = useState(baseline)
  const [errors, setErrors] = useState<Errors>({})
  const [saved, setSaved] = useState(false)
  const dirty = !sameValues(values, baseline)

  function setValue(key: keyof Values, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
    setSaved(false)
    if (key === 'fullName' || key === 'experience') {
      setErrors((current) => ({ ...current, [key]: undefined }))
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dirty || saving) return

    const name = values.fullName.trim()
    const years = values.experience.trim() ? Number(values.experience) : null
    const nextErrors: Errors = {}
    if (!name) nextErrors.fullName = t('nameRequired')
    if (years !== null && (!Number.isInteger(years) || years < 0 || years > 80)) {
      nextErrors.experience = t('experienceInvalid')
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const result = await onSave({
      fullName: name,
      schoolName: values.school.trim() || null,
      subject: values.subject.trim() || null,
      experienceYears: years,
      bio: values.bio.trim() || null,
    })
    if (!result) return

    const committed = fromProfile(result, name)
    setBaseline(committed)
    setValues((current) => (sameValues(current, values) ? committed : current))
    setSaved(true)
  }

  const status: SaveStatus = saving ? 'saving' : failed ? 'failed' : saved && !dirty ? 'saved' : 'idle'
  const name = values.fullName.trim() || baseline.fullName || initialName
  const optional = common('optional')

  return (
    <Card className="yd-settings-card">
      <form className="yd-settings-form" onSubmit={(event) => void submit(event)} noValidate>
        <div className="yd-settings-identity">
          <Avatar name={name} src={profile.avatarUrl} size="lg" />
          <div>
            <h2 className="yd-card-title">{name}</h2>
            {email ? <p className="yd-card-sub">{email}</p> : null}
          </div>
        </div>

        <div className="yd-settings-form-grid">
          <Field label={t('fullName')} error={errors.fullName}>
            <Input
              value={values.fullName}
              onChange={(event) => setValue('fullName', event.target.value)}
              autoComplete="name"
              maxLength={120}
              required
            />
          </Field>
          <Field label={t('school')} optional={optional}>
            <Input
              value={values.school}
              onChange={(event) => setValue('school', event.target.value)}
              placeholder={t('schoolPlaceholder')}
              autoComplete="organization"
              maxLength={200}
            />
          </Field>
          <Field label={t('subject')} optional={optional}>
            <Input
              value={values.subject}
              onChange={(event) => setValue('subject', event.target.value)}
              placeholder={t('subjectPlaceholder')}
              maxLength={120}
            />
          </Field>
          <Field label={t('experienceYears')} optional={optional} error={errors.experience}>
            <Input
              type="number"
              min={0}
              max={80}
              inputMode="numeric"
              value={values.experience}
              onChange={(event) => setValue('experience', event.target.value)}
            />
          </Field>
          <Field label={t('bio')} optional={optional} className="yd-settings-span">
            <Textarea
              value={values.bio}
              onChange={(event) => setValue('bio', event.target.value)}
              placeholder={t('bioPlaceholder')}
              maxLength={1000}
              rows={4}
            />
          </Field>
        </div>

        <div className="yd-settings-actions">
          <Button type="submit" tone="primary" disabled={!dirty} loading={saving}>
            {t('save')}
          </Button>
          <SaveState
            status={status}
            labels={{ saving: common('saving'), saved: common('saved'), failed: common('saveFailed') }}
          />
        </div>
      </form>
    </Card>
  )
}
