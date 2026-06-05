import {
  type Attributes,
  type Context,
  type Link,
  type SpanKind,
} from '@opentelemetry/api'
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { FastifyInstrumentation } from '@opentelemetry/instrumentation-fastify'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { IORedisInstrumentation } from '@opentelemetry/instrumentation-ioredis'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import { PrismaInstrumentation } from '@prisma/instrumentation'
import { NodeSDK } from '@opentelemetry/sdk-node'
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics'
import {
  ParentBasedSampler,
  TraceIdRatioBasedSampler,
  type Sampler,
  type SamplingResult,
} from '@opentelemetry/sdk-trace-base'

export interface InitOtelOptions {
  serviceName: string
}

let sdk: NodeSDK | undefined

class AiAwareSampler implements Sampler {
  private readonly standard = new TraceIdRatioBasedSampler(0.1)
  private readonly ai = new TraceIdRatioBasedSampler(0.5)

  shouldSample(
    context: Context,
    traceId: string,
    spanName: string,
    spanKind: SpanKind,
    attributes: Attributes,
    links: Link[],
  ): SamplingResult {
    const route = String(
      attributes['http.route'] ??
        attributes['url.path'] ??
        attributes['http.target'] ??
        spanName,
    )
    const sampler = /(?:ai|lesson-plan|chat|summary|transcription|scribe)/i.test(route)
      ? this.ai
      : this.standard
    return sampler.shouldSample(context, traceId)
  }

  toString(): string {
    return 'AiAwareSampler{standard=0.1,ai=0.5}'
  }
}

export function initOtel({ serviceName }: InitOtelOptions): void {
  if (sdk || process.env.OTEL_SDK_DISABLED === 'true') return
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT
  const headers = parseHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS)
  const traceEndpoint =
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ??
    (endpoint ? appendSignalPath(endpoint, 'traces') : undefined)
  const metricEndpoint =
    process.env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT ??
    (endpoint ? appendSignalPath(endpoint, 'metrics') : undefined)
  const isProduction = process.env.NODE_ENV === 'production'

  sdk = new NodeSDK({
    serviceName,
    sampler: new ParentBasedSampler({
      root: isProduction ? new AiAwareSampler() : new TraceIdRatioBasedSampler(1),
    }),
    ...(traceEndpoint
      ? { traceExporter: new OTLPTraceExporter({ url: traceEndpoint, headers }) }
      : {}),
    ...(metricEndpoint
      ? {
          metricReaders: [
            new PeriodicExportingMetricReader({
              exporter: new OTLPMetricExporter({ url: metricEndpoint, headers }),
              exportIntervalMillis: 30_000,
            }),
          ],
        }
      : {}),
    instrumentations: [
      new HttpInstrumentation({
        requestHook(span, request) {
          const requestId =
            'headers' in request
              ? request.headers['x-request-id']
              : undefined
          if (typeof requestId === 'string') span.setAttribute('request.id', requestId)
        },
      }),
      new FastifyInstrumentation(),
      new PrismaInstrumentation(),
      new IORedisInstrumentation(),
      new UndiciInstrumentation(),
    ],
  })
  sdk.start()
}

export async function shutdownOtel(): Promise<void> {
  const activeSdk = sdk
  sdk = undefined
  await activeSdk?.shutdown()
}

function parseHeaders(raw: string | undefined): Record<string, string> {
  if (!raw) return {}
  return Object.fromEntries(
    raw
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const separator = entry.indexOf('=')
        return separator < 0
          ? [entry, '']
          : [entry.slice(0, separator), entry.slice(separator + 1)]
      }),
  )
}

function appendSignalPath(endpoint: string, signal: 'traces' | 'metrics'): string {
  return `${endpoint.replace(/\/$/, '')}/v1/${signal}`
}
