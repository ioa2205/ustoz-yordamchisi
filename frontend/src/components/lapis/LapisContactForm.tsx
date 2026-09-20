'use client'

import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { submitContactMessage } from '@/components/marketing/contact-api'

/**
 * Contact form in the Lapis language. Reuses the existing `submitContactMessage`
 * call so the backend contract is unchanged — only the surface is new.
 *
 * Fields are tonal planes, not bordered inputs: the field reads as a recess in
 * the plaster. Focus is the one place an outline is allowed (doc S6.1), and it
 * is a deliberate gold ring rather than the browser default.
 */
export function LapisContactForm() {
  const t = useTranslations('lapis')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setState('sending')
    try {
      await submitContactMessage({
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        subject: String(form.get('subject') ?? ''),
        message: String(form.get('message') ?? ''),
      })
      setState('sent')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') {
    return (
      <div className="bg-[hsl(var(--plane-1))] p-10 sm:p-14">
        <p className="display-md text-[hsl(var(--ink-hi))]">
          {t('contact.form.successTitle')}
        </p>
        <p className="mt-5 text-lg text-[hsl(var(--ink-mid))]">
          {t('contact.form.successBody')}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="bg-[hsl(var(--plane-1))] p-8 sm:p-12">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="name" label={t('contact.form.name')} required autoComplete="name" />
        <Field
          name="email"
          label={t('contact.form.email')}
          type="email"
          required
          autoComplete="email"
        />
      </div>
      <div className="mt-6">
        <Field name="subject" label={t('contact.form.subject')} required />
      </div>
      <div className="mt-6">
        <label className="label block text-[hsl(var(--mark))]" htmlFor="message">
          {t('contact.form.message')}
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={6}
          placeholder={t('contact.form.messagePlaceholder')}
          className="mt-3 w-full resize-y bg-[hsl(var(--plane-2))] px-4 py-3.5 text-base text-[hsl(var(--ink-hi))] placeholder:text-[hsl(var(--ink-low))]"
        />
      </div>

      {state === 'error' ? (
        <div className="mt-6 bg-[hsl(var(--plane-2))] p-5">
          <p className="font-semibold text-[hsl(var(--terra))]">
            {t('contact.form.errorTitle')}
          </p>
          <p className="mt-2 text-sm text-[hsl(var(--ink-mid))]">
            {t('contact.form.errorBody')}
          </p>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={state === 'sending'}
        className="mt-8 bg-[hsl(var(--lapis))] px-8 py-4 text-sm font-semibold tracking-wide text-[hsl(var(--on-lapis))] transition-opacity duration-150 hover:opacity-90 disabled:opacity-60"
      >
        {state === 'sending' ? t('contact.form.sending') : t('contact.form.submit')}
      </button>
    </form>
  )
}

function Field({
  name,
  label,
  type = 'text',
  required,
  autoComplete,
}: {
  name: string
  label: string
  type?: string
  required?: boolean
  autoComplete?: string
}) {
  return (
    <div>
      <label className="label block text-[hsl(var(--mark))]" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        className="mt-3 w-full bg-[hsl(var(--plane-2))] px-4 py-3.5 text-base text-[hsl(var(--ink-hi))] placeholder:text-[hsl(var(--ink-low))]"
      />
    </div>
  )
}
