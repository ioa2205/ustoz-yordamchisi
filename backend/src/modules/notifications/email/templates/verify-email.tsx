import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

export function VerifyEmail(props: { locale?: string; url?: string }) {
  return (
    <BaseEmail
      preview={t(props.locale, 'email.verifyEmail.preview')}
      title={t(props.locale, 'email.verifyEmail.title')}
      body={t(props.locale, 'email.verifyEmail.body')}
      cta={t(props.locale, 'email.verifyEmail.cta')}
      url={props.url}
    />
  )
}
