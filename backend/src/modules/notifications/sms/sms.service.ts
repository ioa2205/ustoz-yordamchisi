import { Injectable, Logger } from '@nestjs/common'
import Handlebars from 'handlebars'
import { t } from '@app/i18n'
import { EnvService } from '../../../config/env.service.js'
import { SmsProducer } from '../../jobs/producers/sms.producer.js'
import type { SmsJob } from '../../jobs/queues.js'
import { NotificationPreferencesService } from '../preferences.service.js'
import { EskizClient } from './eskiz.client.js'
import { SMS_TEMPLATES } from './templates.js'

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name)

  constructor(
    private readonly producer: SmsProducer,
    private readonly eskiz: EskizClient,
    private readonly prefs: NotificationPreferencesService,
    private readonly env: EnvService,
  ) {
    Handlebars.registerHelper('t', (key: string, options) =>
      t(options.data.root.locale, key, options.data.root.props),
    )
  }

  async send(
    template: string,
    args: {
      to: string
      props?: Record<string, unknown>
      userId?: string
      locale?: string | undefined
      topic?: string | undefined
      requestId?: string | undefined
    },
  ): Promise<string | null> {
    const userId = args.userId ?? 'system'
    if (!(await this.prefs.allowsSms(userId, args.topic))) return null
    return this.producer.enqueue({
      userId,
      to: args.to,
      template,
      props: args.props ?? {},
      locale: args.locale,
      topic: args.topic,
      requestId: args.requestId,
    })
  }

  async deliver(job: SmsJob): Promise<{ sent: true; provider: 'eskiz' | 'log' }> {
    if (!(await this.prefs.allowsSms(job.userId, job.topic))) {
      this.logger.log({ template: job.template, to: job.to }, 'sms_skipped_preferences')
      return { sent: true, provider: 'log' }
    }
    const source = SMS_TEMPLATES[job.template]
    if (!source) throw new Error(`Unknown SMS template: ${job.template}`)
    const body = Handlebars.compile(source)({ locale: job.locale, props: job.props ?? {} })
    if (this.env.isDevelopment && (!this.env.get('ESKIZ_EMAIL') || !this.env.get('ESKIZ_PASSWORD'))) {
      this.logger.log({ to: job.to, body }, 'sms_dev_log')
      return { sent: true, provider: 'log' }
    }
    await this.eskiz.sendSms({ to: job.to, body })
    return { sent: true, provider: 'eskiz' }
  }
}
