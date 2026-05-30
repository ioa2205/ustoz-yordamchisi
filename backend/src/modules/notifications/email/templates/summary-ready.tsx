import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

export function SummaryReadyEmail(props: { locale?: string; sessionTitle?: string; url?: string }) {
  const vars = { sessionTitle: props.sessionTitle ?? 'your class session' }
  return (
    <BaseEmail
      preview={t(props.locale, 'email.summaryReady.preview', vars)}
      title={t(props.locale, 'email.summaryReady.title', vars)}
      body={t(props.locale, 'email.summaryReady.body', vars)}
      cta={t(props.locale, 'email.summaryReady.cta', vars)}
      url={props.url}
    />
  )
}
