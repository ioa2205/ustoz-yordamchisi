import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

export function WeeklyDigestEmail(props: { locale?: string; url?: string }) {
  return (
    <BaseEmail
      preview={t(props.locale, 'email.weeklyDigest.preview')}
      title={t(props.locale, 'email.weeklyDigest.title')}
      body={t(props.locale, 'email.weeklyDigest.body')}
      cta={t(props.locale, 'email.weeklyDigest.cta')}
      url={props.url}
    />
  )
}
