import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

export function PasswordResetEmail(props: { locale?: string; url?: string }) {
  return (
    <BaseEmail
      preview={t(props.locale, 'email.passwordReset.preview')}
      title={t(props.locale, 'email.passwordReset.title')}
      body={t(props.locale, 'email.passwordReset.body')}
      cta={t(props.locale, 'email.passwordReset.cta')}
      url={props.url}
    />
  )
}
