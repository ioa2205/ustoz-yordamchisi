'use client'

import { useTranslations } from 'next-intl'
import type { ResourceKind } from '@app/zod-schemas/library'
import { Field, Select } from '@/components/desk'
import type { DocKind } from '@/lib/routes'
import { DURATIONS, HANDOUT_KINDS } from '../create-request'

export function KindOptions({
  kind,
  durationMinutes,
  handoutKind,
  onDurationChange,
  onHandoutKindChange,
}: {
  kind: DocKind
  durationMinutes: number
  handoutKind: ResourceKind
  onDurationChange: (minutes: number) => void
  onHandoutKindChange: (handoutKind: ResourceKind) => void
}) {
  const t = useTranslations('app.create.fields')
  const knownDurations: readonly number[] = DURATIONS

  if (kind === 'lesson') {
    return (
      <Field id="duration" label={t('duration')}>
        <Select
          value={durationMinutes}
          onChange={(event) => onDurationChange(Number(event.target.value))}
        >
          {knownDurations.map((minutes) => (
            <option key={minutes} value={minutes}>
              {t('durationValue', { count: minutes })}
            </option>
          ))}
          {!knownDurations.includes(durationMinutes) ? (
            <option value={durationMinutes}>
              {t('durationValue', { count: durationMinutes })}
            </option>
          ) : null}
        </Select>
      </Field>
    )
  }

  if (kind === 'handout') {
    return (
      <Field id="handoutKind" label={t('handoutKind')}>
        <Select
          value={handoutKind}
          onChange={(event) => onHandoutKindChange(event.target.value as ResourceKind)}
        >
          {HANDOUT_KINDS.map((item) => (
            <option key={item} value={item}>
              {t(`handoutKinds.${item}`)}
            </option>
          ))}
        </Select>
      </Field>
    )
  }

  return null
}
