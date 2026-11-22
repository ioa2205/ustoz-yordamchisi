'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { contactMessageSchema } from '@app/zod-schemas/contact'
import { submitContactMessage } from '@/components/marketing/contact-api'
import { cx } from '@/lib/cx'
import { Icon } from './kit'

type Status = 'idle' | 'sending' | 'sent' | 'error'
type FieldName = 'name' | 'email' | 'message'

const TOPICS = ['general', 'school', 'support', 'partnership'] as const

/**
 * Public contact form. Posts to `POST /contact`.
 *
 * Validation runs against the shared zod schema so the browser and the backend
 * agree on "valid"; errors are reported per field with `aria-invalid` +
 * `aria-describedby`, and focus moves to the first one. Status changes are
 * announced through a live region.
 *
 * The submit button stays disabled until hydration: submitting needs JS, and a
 * click before it would fire a native GET and lose the visitor's message.
 */
export function ContactForm() {
  const t = useTranslations('site.contact.form')
  const [status, setStatus] = useState<Status>('idle')
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [ready, setReady] = useState(false)
  const base = useId()

  useEffect(() => setReady(true), [])

  const fieldId = (name: string) => `${base}-${name}`
  const errorId = (name: string) => `${base}-${name}-error`
  const invalid = (name: FieldName) =>
    errors[name] ? { 'aria-invalid': true, 'aria-describedby': errorId(name) } : {}

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      subject: String(data.get('subject') ?? '').trim(),
      message: String(data.get('message') ?? '').trim(),
    }

    const parsed = contactMessageSchema.safeParse(payload)
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]
        if (field === 'name' || field === 'email' || field === 'message') {
          next[field] ??= t(`errors.${field}`)
        }
      }
      setErrors(next)
      setStatus('idle')
      const first = (['name', 'email', 'message'] as const).find((key) => next[key])
      if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }

    setErrors({})
    setStatus('sending')
    try {
      await submitContactMessage(parsed.data)
      setStatus('sent')
      form.reset()
    } catch {
      setStatus('error')
    }
  }

  if (status === 'sent') {
    return (
      <div className="lp-form-card lp-sent" role="status">
        <span className="lp-sent-i" aria-hidden="true">
          <Icon name="check" />
        </span>
        <p className="lp-sent-t">{t('successTitle')}</p>
        <p className="lp-sent-d">{t('successBody')}</p>
        <button type="button" className="lp-btn lp-btn-soft lp-btn-sm" onClick={() => setStatus('idle')}>
          {t('again')}
        </button>
      </div>
    )
  }

  return (
    <form className="lp-form-card lp-form" onSubmit={onSubmit} noValidate>
      <p className="lp-form-t">{t('subtitle')}</p>
      <div className="lp-form-pair">
        <div className="lp-in-f">
          <label htmlFor={fieldId('name')}>{t('name')}</label>
          <input
            id={fieldId('name')}
            name="name"
            className="lp-in"
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            {...invalid('name')}
          />
          {errors.name ? (
            <span className="lp-err" id={errorId('name')}>
              {errors.name}
            </span>
          ) : null}
        </div>
        <div className="lp-in-f">
          <label htmlFor={fieldId('email')}>{t('email')}</label>
          <input
            id={fieldId('email')}
            name="email"
            type="email"
            inputMode="email"
            className="lp-in"
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            {...invalid('email')}
          />
          {errors.email ? (
            <span className="lp-err" id={errorId('email')}>
              {errors.email}
            </span>
          ) : null}
        </div>
      </div>

      <div className="lp-in-f">
        <label htmlFor={fieldId('subject')}>{t('subject')}</label>
        <span className="lp-select">
          <select id={fieldId('subject')} name="subject" className="lp-in" defaultValue="">
            <option value="" disabled>
              {t('subjectPlaceholder')}
            </option>
            {TOPICS.map((topic) => (
              <option key={topic} value={t(`topics.${topic}`)}>
                {t(`topics.${topic}`)}
              </option>
            ))}
          </select>
          <Icon name="chev" />
        </span>
      </div>

      <div className="lp-in-f">
        <label htmlFor={fieldId('message')}>{t('message')}</label>
        <textarea
          id={fieldId('message')}
          name="message"
          className="lp-in lp-ta"
          placeholder={t('messagePlaceholder')}
          {...invalid('message')}
        />
        {errors.message ? (
          <span className="lp-err" id={errorId('message')}>
            {errors.message}
          </span>
        ) : null}
      </div>

      {status === 'error' ? (
        <div className="lp-notice">
          <b>{t('errorTitle')}</b>
          <span>{t('errorBody')}</span>
        </div>
      ) : null}

      <button
        type="submit"
        className={cx('lp-btn lp-btn-ink lp-submit')}
        disabled={!ready || status === 'sending'}
        data-busy={status === 'sending' ? '' : undefined}
      >
        {status === 'sending' ? t('sending') : t('submit')}
        {status === 'sending' ? (
          <span className="lp-spin" aria-hidden="true" />
        ) : (
          <Icon name="arrow" className="lp-arr" />
        )}
      </button>

      <p className="lp-form-note">
        <Icon name="lock" />
        {t('privacy')}
      </p>

      <p className="lp-sr" role="status" aria-live="polite">
        {status === 'sending' ? t('sending') : status === 'error' ? t('errorTitle') : ''}
      </p>
    </form>
  )
}
