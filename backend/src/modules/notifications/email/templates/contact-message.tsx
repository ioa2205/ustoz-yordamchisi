import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

/**
 * Internal notification sent to the sales inbox when a visitor submits the
 * marketing contact form. `url` is a `mailto:` link so support can reply in one
 * click. Rendered in the inbox locale (defaults to English).
 */
export function ContactMessageEmail(props: {
  locale?: string
  name?: string
  email?: string
  subject?: string
  message?: string
  url?: string
}) {
  const vars = {
    name: props.name ?? '',
    email: props.email ?? '',
    subject: props.subject ?? '—',
    message: props.message ?? '',
  }
  return (
    <BaseEmail
      preview={t(props.locale, 'email.contactMessage.preview', vars)}
      title={t(props.locale, 'email.contactMessage.title')}
      body={t(props.locale, 'email.contactMessage.body', vars)}
      cta={t(props.locale, 'email.contactMessage.cta')}
      url={props.url}
    />
  )
}
