import { BadRequestException, Injectable, Logger } from '@nestjs/common'
import { ExportProducer } from '../jobs/producers/export.producer.js'

export type ExportFormat = 'pdf' | 'docx' | 'pptx' | 'csv'
export type ExportResourceType = 'lesson' | 'resource' | 'presentation' | 'quiz'

const ALLOWED_FORMATS: Record<ExportResourceType, ReadonlySet<ExportFormat>> = {
  lesson: new Set(['pdf', 'docx']),
  resource: new Set(['pdf', 'docx']),
  presentation: new Set(['pptx', 'pdf']),
  quiz: new Set(['pdf', 'docx']),
}

@Injectable()
export class ExportsService {
  private readonly logger = new Logger(ExportsService.name)

  constructor(private readonly producer: ExportProducer) {}

  async enqueue(args: {
    userId: string
    requestId: string
    resourceType: ExportResourceType
    resourceId: string
    format: ExportFormat
  }): Promise<{ jobId: string; status: 'queued' }> {
    const allowed = ALLOWED_FORMATS[args.resourceType]
    if (!allowed.has(args.format)) {
      throw new BadRequestException(
        `Format '${args.format}' is not supported for ${args.resourceType}`,
      )
    }
    /**
     * The job result includes a signed download URL once the worker finishes
     * rendering. The processor uploads under `private/exports/<userId>/<jobId>/`
     * and returns the presigned URL — see export.processor.ts.
     */
    const producerFormat: 'pdf' | 'docx' | 'csv' =
      args.format === 'pptx' ? 'pdf' : args.format
    const jobId = await this.producer.enqueue({
      userId: args.userId,
      requestId: args.requestId,
      resourceType: `${args.resourceType}:${args.format}`,
      resourceId: args.resourceId,
      format: producerFormat,
    })
    this.logger.log(
      { jobId, resourceType: args.resourceType, resourceId: args.resourceId, format: args.format },
      'export_enqueued',
    )
    return { jobId, status: 'queued' }
  }
}
