import { Logger } from '@nestjs/common'
import { Processor, WorkerHost } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import { R2Client } from '../../files/r2.client.js'
import { QueueName, type ExportJob } from '../queues.js'

export interface ExportJobResult {
  url: string
  key: string
  /** Echoed back so the FE can show user-friendly filenames in the download tab. */
  filename: string
  expiresAt: string
  /** Whether the rendering pipeline produced a real artifact or a placeholder. */
  placeholder: boolean
}

/**
 * Phase 15 — export worker.
 *
 * Renders the requested resource into a downloadable artifact, uploads it
 * to R2 under `private/exports/<userId>/<jobId>/`, and returns a signed
 * download URL through the job result. The FE picks that URL up via
 * `useJob` and opens it in a new tab.
 *
 * Real PDF/PPTX rendering (Playwright + pptxgenjs) is a roadmap item.
 * Until then we emit a small placeholder buffer so the end-to-end signed-
 * URL plumbing can be exercised in tests and dev.
 */
@Processor(QueueName.Export, { concurrency: 1 })
export class ExportProcessor extends WorkerHost {
  private readonly logger = new Logger(ExportProcessor.name)

  constructor(private readonly r2: R2Client) {
    super()
  }

  async process(job: Job<ExportJob>): Promise<ExportJobResult | { stub: true }> {
    const jobId = job.id ?? job.data.requestId
    const { resourceType, resourceId, format, userId } = job.data
    const filename = buildFilename(resourceType, resourceId, format)
    const key = `private/exports/${userId}/${jobId}/${filename}`

    this.logger.log(
      { jobId, resourceType, resourceId, format, key },
      'export_job_start',
    )

    if (!this.r2.configured) {
      this.logger.warn(
        { jobId },
        'export_job_no_r2_configured — returning legacy stub',
      )
      return { stub: true }
    }

    const buffer = renderPlaceholder({ resourceType, resourceId, format })
    const contentType = contentTypeFor(format)

    await this.r2.putObject(key, buffer, contentType)

    const signed = await this.r2.getSignedDownloadUrl({
      key,
      expiresIn: 60 * 60, // 1 hour download window
      asAttachment: true,
      filename,
    })

    return {
      url: signed.url,
      key,
      filename,
      expiresAt: signed.expiresAt.toISOString(),
      placeholder: true,
    }
  }
}

function buildFilename(resourceType: string, resourceId: string, format: string): string {
  const safeType = resourceType.replace(/[^a-z0-9-]/gi, '_')
  const safeId = resourceId.replace(/[^a-z0-9-]/gi, '_')
  return `${safeType}-${safeId}.${format}`
}

function contentTypeFor(format: string): string {
  switch (format) {
    case 'pdf':
      return 'application/pdf'
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    case 'csv':
      return 'text/csv'
    default:
      return 'application/octet-stream'
  }
}

function renderPlaceholder(args: {
  resourceType: string
  resourceId: string
  format: string
}): Buffer {
  /**
   * Pre-Phase-15 the processor returned `{ stub: true }`. We now upload a
   * tiny payload so the signed-URL flow can be exercised end-to-end.
   * Replace with Playwright-based PDF rendering and `pptxgenjs` once those
   * deps are added (roadmap).
   */
  const text = [
    'Ustoz Yordamchisi — export placeholder',
    '',
    `resourceType: ${args.resourceType}`,
    `resourceId: ${args.resourceId}`,
    `format: ${args.format}`,
    '',
    'Real renderer pending — see Phase 15 deliverables.',
  ].join('\n')
  return Buffer.from(text, 'utf8')
}
