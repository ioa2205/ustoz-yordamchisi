import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

export function WelcomeEmail(props: { locale?: string; name?: string; url?: string }) {
  const vars = { name: props.name ?? 'teacher' }
  return (
    <BaseEmail
      preview={t(props.locale, 'email.welcome.preview', vars)}
      title={t(props.locale, 'email.welcome.title', vars)}
      body={t(props.locale, 'email.welcome.body', vars)}
      cta={t(props.locale, 'email.welcome.cta', vars)}
      url={props.url}
    />
  )
}
