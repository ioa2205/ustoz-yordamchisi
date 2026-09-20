'use client'

import type { FormEvent, ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check } from 'lucide-react'
import { ActionDock, Button, PageHead, Segmented, Select } from '@/components/ua'
import { GRADES } from '@/features/_shared/content-list/content-types'

export type ContentLanguage = 'uz' | 'ru' | 'en'

/**
 * The frame every "make something new" page shares: a compact head, the form
 * on the left, and on the right what will be made (then its progress). On a
 * phone the create button sits in the action dock, within thumb reach.
 */
export function WizardFrame({
  formId,
  listHref,
  listLabel,
  title,
  sub,
  submitLabel,
  busy,
  onSubmit,
  canvas,
  children,
}: {
  formId: string
  listHref: string
  listLabel: string
  title: string
  sub: string
  submitLabel: string
  busy: boolean
  onSubmit: () => void
  canvas: ReactNode
  children: ReactNode
}) {
  const common = useTranslations('common')
  const w = useTranslations('content.common.wizard')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!busy) onSubmit()
  }

  return (
    <div className="ua-page">
      <PageHead
        size="compact"
        crumbs={[{ label: listLabel, href: listHref }, { label: title }]}
        crumbsLabel={common('breadcrumbs')}
        title={title}
        sub={sub}
      />
      <div className="ua-wiz">
        <form id={formId} className="ua-card ua-form ua-wiz-form ua-in" onSubmit={submit} noValidate>
          {children}
          <div className="ua-form-actions ua-desk-only">
            <Button tone="primary" size="lg" type="submit" busy={busy} disabled={busy}>
              {submitLabel}
            </Button>
          </div>
        </form>
        <div className="ua-wiz-side ua-in" style={{ ['--i' as string]: 1 }}>
          {canvas}
        </div>
      </div>
      <ActionDock label={w('dockLabel')}>
        <Button tone="primary" type="submit" form={formId} busy={busy} disabled={busy}>
          {submitLabel}
        </Button>
      </ActionDock>
    </div>
  )
}

/** Before generation starts: what this page will make. */
export function WizardIdle({ items }: { items: string[] }) {
  const w = useTranslations('content.common.wizard')
  return (
    <>
      <h2 className="ua-card-title">{w('canvasTitle')}</h2>
      <ul className="ua-gen-list">
        {items.map((item) => (
          <li key={item}>
            <i aria-hidden="true">
              <Check size={13} strokeWidth={3} />
            </i>
            {item}
          </li>
        ))}
      </ul>
      <p className="ua-hint">{w('canvasNote')}</p>
    </>
  )
}

/** The school grades as a native select (a phone shows its own picker). */
export function GradeSelect({
  value,
  onChange,
  id,
  invalid,
}: {
  value: string
  onChange: (value: string) => void
  id?: string | undefined
  invalid?: boolean | undefined
}) {
  const w = useTranslations('content.common.wizard')
  const known = GRADES.map(String)
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid || undefined}>
      <option value="">{w('gradePick')}</option>
      {known.map((grade) => (
        <option key={grade} value={grade}>
          {w('gradeOption', { grade })}
        </option>
      ))}
      {value && !known.includes(value) ? <option value={value}>{value}</option> : null}
    </Select>
  )
}

/** The language a material is written in; starts at the teacher's own. */
export function useDefaultContentLanguage(): ContentLanguage {
  const locale = useLocale()
  return locale === 'ru' || locale === 'en' ? locale : 'uz'
}

export function LanguagePicker({ value, onChange }: { value: ContentLanguage; onChange: (value: ContentLanguage) => void }) {
  const w = useTranslations('content.common.wizard')
  const tc = useTranslations('content.common')
  return (
    <div className="ua-field">
      <span className="ua-label" aria-hidden="true">
        {w('language')}
      </span>
      <Segmented
        label={w('language')}
        value={value}
        onChange={onChange}
        fill
        options={[
          { value: 'uz', label: tc('languageUzbek') },
          { value: 'ru', label: tc('languageRussian') },
          { value: 'en', label: tc('languageEnglish') },
        ]}
      />
    </div>
  )
}

/** Focus the first field a form flagged, so the teacher sees what's missing. */
export function focusFirstInvalid(formId: string) {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`#${formId} [aria-invalid="true"]`)?.focus()
  })
}
