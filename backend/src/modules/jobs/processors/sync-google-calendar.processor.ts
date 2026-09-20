import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { OAuth2Client, type Credentials } from 'google-auth-library'
import { CalendarEventType, IntegrationProvider } from '@prisma/client'
import { PrismaService } from '../../../prisma/prisma.service.js'
import { EnvService } from '../../../config/env.service.js'
import { decryptTokens, encryptTokens } from '../../../prisma/encryption.js'
import { TenantContextService } from '../../../prisma/tenant-context.service.js'
import { QueueName, type SyncGoogleCalendarJob } from '../queues.js'

/** A trimmed view of the Google Calendar `events.list` item shape we consume. */
interface GoogleEvent {
  id?: string
  status?: string
  summary?: string
  description?: string
  location?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
}

interface GoogleEventsPage {
  items?: GoogleEvent[]
  nextPageToken?: string
}

const MAX_PAGES = 6
const PAST_WINDOW_MS = 30 * 24 * 60 * 60 * 1000
const FUTURE_WINDOW_MS = 180 * 24 * 60 * 60 * 1000

/**
 * Pulls events from a connected Google Calendar and mirrors them into
 * `CalendarEvent` rows (`type: GOOGLE`). Idempotent: rows are keyed by
 * `googleEventId`, so re-running reconciles updates and tombstones cancelled
 * events. Runs only on the worker (`WORKER_MODE=on|both`).
 */
@Processor(QueueName.SyncGoogleCalendar, { concurrency: 2 })
export class SyncGoogleCalendarProcessor extends WorkerHost {
  private readonly logger = new Logger(SyncGoogleCalendarProcessor.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
    private readonly tenant: TenantContextService,
  ) {
    super()
  }

  /** Phase 3: writes CalendarEvent rows, so it runs in the owner's scope. */
  async process(job: Job<SyncGoogleCalendarJob>): Promise<{ upserted: number; deleted: number }> {
    return this.tenant.runForUserId(job.data.userId, 'job:sync-google-calendar', () =>
      this.sync(job),
    )
  }

  private async sync(job: Job<SyncGoogleCalendarJob>): Promise<{ upserted: number; deleted: number }> {
    const { userId, calendarId } = job.data
    const integration = await this.prisma.userIntegration.findUnique({
      where: { userId_provider: { userId, provider: IntegrationProvider.GOOGLE_CALENDAR } },
    })
    if (!integration || !integration.isConnected) {
      this.logger.warn({ userId }, 'sync_google_calendar_not_connected')
      return { upserted: 0, deleted: 0 }
    }

    const client = this.buildClient()
    if (!client) {
      this.logger.warn('sync_google_calendar_oauth_unconfigured')
      return { upserted: 0, deleted: 0 }
    }
    const credentials = decryptTokens<Credentials>(Buffer.from(integration.encryptedTokens))
    client.setCredentials(credentials)

    // Forces a refresh when the access token is stale, using the stored
    // refresh token. The refreshed creds are persisted below.
    const accessToken = (await client.getAccessToken()).token
    if (!accessToken) {
      this.logger.warn({ userId }, 'sync_google_calendar_no_access_token')
      return { upserted: 0, deleted: 0 }
    }

    const now = Date.now()
    const events = await this.fetchEvents(
      accessToken,
      calendarId || 'primary',
      new Date(now - PAST_WINDOW_MS),
      new Date(now + FUTURE_WINDOW_MS),
    )

    let upserted = 0
    let deleted = 0
    for (const event of events) {
      if (!event.id) continue
      if (event.status === 'cancelled') {
        const res = await this.prisma.calendarEvent.deleteMany({
          where: { ownerId: userId, googleEventId: event.id },
        })
        deleted += res.count
        continue
      }
      const range = toRange(event)
      if (!range) continue
      const data = {
        title: event.summary?.trim() || '(untitled event)',
        description: event.description ?? null,
        location: event.location ?? null,
        type: CalendarEventType.GOOGLE,
        startsAt: range.startsAt,
        endsAt: range.endsAt,
        allDay: range.allDay,
      }
      const existing = await this.prisma.calendarEvent.findFirst({
        where: { ownerId: userId, googleEventId: event.id },
        select: { id: true },
      })
      if (existing) {
        await this.prisma.calendarEvent.update({ where: { id: existing.id }, data })
      } else {
        await this.prisma.calendarEvent.create({
          data: { ...data, ownerId: userId, googleEventId: event.id },
        })
      }
      upserted += 1
    }

    // Persist refreshed credentials (access token / expiry may have rotated)
    // and stamp the sync time so the UI can show "last synced".
    await this.prisma.userIntegration.update({
      where: { id: integration.id },
      data: {
        encryptedTokens: encryptTokens(client.credentials),
        lastSyncAt: new Date(),
      },
    })

    this.logger.log({ jobId: job.id, userId, upserted, deleted }, 'sync_google_calendar_done')
    return { upserted, deleted }
  }

  private buildClient(): OAuth2Client | null {
    const clientId = this.env.get('GOOGLE_CLIENT_ID')
    const clientSecret = this.env.get('GOOGLE_CLIENT_SECRET')
    if (!clientId || !clientSecret) return null
    return new OAuth2Client({ clientId, clientSecret })
  }

  private async fetchEvents(
    accessToken: string,
    calendarId: string,
    timeMin: Date,
    timeMax: Date,
  ): Promise<GoogleEvent[]> {
    const out: GoogleEvent[] = []
    let pageToken: string | undefined
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const url = new URL(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      )
      url.searchParams.set('timeMin', timeMin.toISOString())
      url.searchParams.set('timeMax', timeMax.toISOString())
      url.searchParams.set('singleEvents', 'true')
      url.searchParams.set('orderBy', 'startTime')
      url.searchParams.set('maxResults', '250')
      if (pageToken) url.searchParams.set('pageToken', pageToken)

      const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
      if (!res.ok) {
        const body = await res.text()
        throw new Error(`Google Calendar API ${res.status}: ${body.slice(0, 300)}`)
      }
      const json = (await res.json()) as GoogleEventsPage
      if (json.items) out.push(...json.items)
      if (!json.nextPageToken) break
      pageToken = json.nextPageToken
    }
    return out
  }
}

function toRange(
  event: GoogleEvent,
): { startsAt: Date; endsAt: Date; allDay: boolean } | null {
  const startDateTime = event.start?.dateTime
  const endDateTime = event.end?.dateTime
  if (startDateTime && endDateTime) {
    return { startsAt: new Date(startDateTime), endsAt: new Date(endDateTime), allDay: false }
  }
  const startDate = event.start?.date
  const endDate = event.end?.date
  if (startDate) {
    const startsAt = new Date(`${startDate}T00:00:00.000Z`)
    // Google's all-day `end.date` is exclusive; fall back to start when absent.
    const endsAt = endDate ? new Date(`${endDate}T00:00:00.000Z`) : startsAt
    return { startsAt, endsAt, allDay: true }
  }
  return null
}
