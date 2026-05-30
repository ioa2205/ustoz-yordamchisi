import { Injectable, Logger } from '@nestjs/common'
import { render } from '@react-email/render'
import { Resend } from 'resend'
import nodemailer from 'nodemailer'
import React from 'react'
import { t } from '@app/i18n'
import { EnvService } from '../../../config/env.service.js'
import { EmailProducer } from '../../jobs/producers/email.producer.js'
import type { EmailJob } from '../../jobs/queues.js'
import { NotificationPreferencesService } from '../preferences.service.js'
import { ContactMessageEmail } from './templates/contact-message.js'
import { InterventionSuggestedEmail } from './templates/intervention-suggested.js'
import { PasswordResetEmail } from './templates/password-reset.js'
import { SummaryReadyEmail } from './templates/summary-ready.js'
import { VerifyEmail } from './templates/verify-email.js'
import { WeeklyDigestEmail } from './templates/weekly-digest.js'
import { WelcomeEmail } from './templates/welcome.js'

export type EmailTemplateName =
  | 'welcome'
  | 'password-reset'
  | 'verify-email'
  | 'weekly-digest'
  | 'intervention-suggested'
  | 'summary-ready'
  | 'contact-message'

const SUBJECT_KEYS: Record<EmailTemplateName, string> = {
  welcome: 'email.welcome.subject',
  'password-reset': 'email.passwordReset.subject',
  'verify-email': 'email.verifyEmail.subject',
  'weekly-digest': 'email.weeklyDigest.subject',
  'intervention-suggested': 'email.interventionSuggested.subject',
  'summary-ready': 'email.summaryReady.subject',
  'contact-message': 'email.contactMessage.subject',
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name)

  constructor(
    private readonly env: EnvService,
    private readonly producer: EmailProducer,
    private readonly prefs: NotificationPreferencesService,
  ) {}

  async send(
    template: EmailTemplateName,
    args: {
      to: string
      subject?: string
      props?: Record<string, unknown>
      userId?: string
      locale?: string | undefined
      topic?: string | undefined
      requestId?: string | undefined
    },
  ): Promise<string | null> {
    const userId = args.userId ?? 'system'
    if (!(await this.prefs.allowsEmail(userId, args.topic))) return null
    return this.producer.enqueue({
      userId,
      to: args.to,
      template,
      ...(args.subject ? { subject: args.subject } : {}),
      props: args.props ?? {},
      locale: args.locale,
      topic: args.topic,
      requestId: args.requestId,
    })
  }

  async deliver(job: EmailJob): Promise<{ sent: true; provider: 'smtp' | 'resend' | 'log' }> {
    if (!(await this.prefs.allowsEmail(job.userId, job.topic))) {
      this.logger.log({ template: job.template, to: job.to }, 'email_skipped_preferences')
      return { sent: true, provider: 'log' }
    }
    const template = assertTemplate(job.template)
    const props = { ...(job.data ?? {}), ...(job.props ?? {}), locale: job.locale }
    const subject = job.subject ?? t(job.locale, SUBJECT_KEYS[template], props as Record<string, string>)
    const html = await render(templateElement(template, props))
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

    if (!this.env.isProduction) {
      const transport = nodemailer.createTransport(this.env.get('MAILCATCHER_SMTP_URL'))
      await transport.sendMail({
        from: this.env.get('EMAIL_FROM'),
        to: job.to,
        subject,
        html,
        text,
      })
      return { sent: true, provider: 'smtp' }
    }

    const apiKey = this.env.get('RESEND_API_KEY')
    if (!apiKey) {
      this.logger.warn({ to: job.to, template: job.template }, 'resend_missing_api_key')
      return { sent: true, provider: 'log' }
    }
    const resend = new Resend(apiKey)
    await resend.emails.send({
      from: this.env.get('EMAIL_FROM'),
      to: job.to,
      subject,
      html,
      text,
    })
    return { sent: true, provider: 'resend' }
  }
}

function assertTemplate(template: string): EmailTemplateName {
  if (
    template === 'welcome' ||
    template === 'password-reset' ||
    template === 'verify-email' ||
    template === 'weekly-digest' ||
    template === 'intervention-suggested' ||
    template === 'summary-ready' ||
    template === 'contact-message'
  ) {
    return template
  }
  throw new Error(`Unknown email template: ${template}`)
}

function templateElement(template: EmailTemplateName, props: Record<string, unknown>): React.ReactElement {
  switch (template) {
    case 'welcome':
      return React.createElement(WelcomeEmail, props)
    case 'password-reset':
      return React.createElement(PasswordResetEmail, props)
    case 'verify-email':
      return React.createElement(VerifyEmail, props)
    case 'weekly-digest':
      return React.createElement(WeeklyDigestEmail, props)
    case 'intervention-suggested':
      return React.createElement(InterventionSuggestedEmail, props)
    case 'summary-ready':
      return React.createElement(SummaryReadyEmail, props)
    case 'contact-message':
      return React.createElement(ContactMessageEmail, props)
  }
}
