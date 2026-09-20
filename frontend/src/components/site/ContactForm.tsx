'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { contactMessageSchema } from '@app/zod-schemas/contact'
import { submitContactMessage } from '@/components/marketing/contact-api'

type Status = 'idle' | 'sending' | 'sent' | 'error'
type FieldName = 'name' | 'email' | 'message'

const TOPICS = ['general', 'school', 'support', 'partnership'] as const

/**
 * Public contact form. Posts to the same `POST /contact` endpoint the previous
 * marketing surface used — only the presentation is new.
 *
 * Validation runs against the shared zod schema so the browser and the backend
 * agree on what "valid" means, and errors are reported per field with
 * `aria-invalid` + `aria-describedby`. Status changes are announced through a
 * live region, because a visitor using a screen reader otherwise has no way to
 * know the message went anywhere.
 *
 * The submit button is disabled until the component has mounted. Submitting
 * needs JavaScript (the POST goes to the API, not to this route), and a click
 * landing in the gap between paint and hydration would otherwise fire a native
 * GET that navigates away and throws the visitor's message on the floor.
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
      // Move focus to the first problem so keyboard users aren't left guessing.
      const first = Object.keys(next)[0]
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
      <div className="uya-contact-form-success">
        <div className="uy-notice uy-notice-ok" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            <b style={{ display: 'block', fontWeight: 700 }}>{t('successTitle')}</b>
            <span style={{ display: 'block', marginTop: 4 }}>{t('successBody')}</span>
          </span>
        </div>
        <button
          type="button"
          className="uy-btn uy-btn-outline uy-btn-sm"
          style={{ marginTop: 20 }}
          onClick={() => setStatus('idle')}
        >
          {t('again')}
        </button>
      </div>
    )
  }

  return (
    <div className="uya-contact-form-shell">
      <form className="uy-form uya-contact-form" onSubmit={onSubmit} noValidate>
        <div className="uya-contact-form-short">
          <label htmlFor={fieldId('name')}>
            <span>{t('name')}</span>
          </label>
          <input
            id={fieldId('name')}
            name="name"
            className="uy-input"
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? errorId('name') : undefined}
          />
          {errors.name ? (
            <span className="uy-error" id={errorId('name')}>
              {errors.name}
            </span>
          ) : null}
        </div>

        <div className="uya-contact-form-short">
          <label htmlFor={fieldId('email')}>
            <span>{t('email')}</span>
          </label>
          <input
            id={fieldId('email')}
            name="email"
            type="email"
            inputMode="email"
            className="uy-input"
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? errorId('email') : undefined}
          />
          {errors.email ? (
            <span className="uy-error" id={errorId('email')}>
              {errors.email}
            </span>
          ) : null}
        </div>

        <div>
          <label htmlFor={fieldId('subject')}>
            <span>{t('subject')}</span>
          </label>
          <select id={fieldId('subject')} name="subject" className="uy-select" defaultValue="">
            <option value="" disabled>
              {t('subjectPlaceholder')}
            </option>
            {TOPICS.map((topic) => (
              <option key={topic} value={t(`topics.${topic}`)}>
                {t(`topics.${topic}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={fieldId('message')}>
            <span>{t('message')}</span>
          </label>
          <textarea
            id={fieldId('message')}
            name="message"
            className="uy-textarea"
            placeholder={t('messagePlaceholder')}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? errorId('message') : undefined}
          />
          {errors.message ? (
            <span className="uy-error" id={errorId('message')}>
              {errors.message}
            </span>
          ) : null}
        </div>

        {status === 'error' ? (
          <div className="uy-notice uy-notice-error">
            <AlertCircle size={18} aria-hidden="true" />
            <span>
              <b style={{ display: 'block', fontWeight: 700 }}>{t('errorTitle')}</b>
              <span style={{ display: 'block', marginTop: 4 }}>{t('errorBody')}</span>
            </span>
          </div>
        ) : null}

        <button
          type="submit"
          className="uy-btn uy-btn-block"
          disabled={!ready || status === 'sending'}
          // Inert only until hydration lands, so it keeps its normal look —
          // dimming it would read as broken on a slow connection.
          data-hydrating={!ready ? 'true' : undefined}
        >
          {status === 'sending' ? (
            <>
              <Loader2 size={17} aria-hidden="true" className="uy-spin" />
              {t('sending')}
            </>
          ) : (
            <>
              {t('submit')}
              <ArrowRight size={17} aria-hidden="true" />
            </>
          )}
        </button>

        <p className="uy-form-note">
          {t('privacy')}
        </p>

        {/* Announces sending / failure without stealing focus. */}
        <p className="sr-only" role="status" aria-live="polite">
          {status === 'sending' ? t('sending') : status === 'error' ? t('errorTitle') : ''}
        </p>
      </form>
    </div>
  )
}
