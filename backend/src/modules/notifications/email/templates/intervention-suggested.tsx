import React from 'react'
import { t } from '@app/i18n'
import { BaseEmail } from './base.js'

export function InterventionSuggestedEmail(props: {
  locale?: string
  studentName?: string
  subject?: string
  url?: string
}) {
  const vars = { studentName: props.studentName ?? 'A student', subject: props.subject ?? 'class' }
  return (
    <BaseEmail
      preview={t(props.locale, 'email.interventionSuggested.preview', vars)}
      title={t(props.locale, 'email.interventionSuggested.title', vars)}
      body={t(props.locale, 'email.interventionSuggested.body', vars)}
      cta={t(props.locale, 'email.interventionSuggested.cta', vars)}
      url={props.url}
    />
  )
}
