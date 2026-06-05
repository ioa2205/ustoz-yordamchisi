import {
  context,
  metrics,
  propagation,
  SpanKind,
  trace,
  type Context,
} from '@opentelemetry/api'

interface BullMqSpan {
  setSpanOnContext(ctx: Context): Context
  setAttribute(key: string, value: unknown): void
  setAttributes(attributes: Record<string, unknown>): void
  addEvent(name: string, attributes?: Record<string, unknown>): void
  recordException(exception: unknown): void
  end(): void
}

interface BullMqTelemetry {
  tracer: {
    startSpan(name: string, options?: { kind?: number }, ctx?: Context): BullMqSpan
  }
  contextManager: {
    active(): Context
    with<T>(ctx: Context, fn: () => T): T
    getMetadata(ctx: Context): string
    fromMetadata(activeContext: Context, metadata: string): Context
  }
  meter: ReturnType<typeof metrics.getMeter>
}

export function createBullMqTelemetry(): BullMqTelemetry {
  const tracer = trace.getTracer('ustoz-yordamchisi-bullmq')
  return {
    tracer: {
      startSpan(name, options, ctx = context.active()) {
        const span = tracer.startSpan(
          `bullmq.${name}`,
          { kind: toOtelSpanKind(options?.kind) },
          ctx,
        )
        return {
          setSpanOnContext: (target) => trace.setSpan(target, span),
          setAttribute: (key, value) => span.setAttribute(key, value as never),
          setAttributes: (attributes) => span.setAttributes(attributes as never),
          addEvent: (event, attributes) => span.addEvent(event, attributes as never),
          recordException: (exception) => span.recordException(exception as never),
          end: () => span.end(),
        }
      },
    },
    contextManager: {
      active: () => context.active(),
      with: (ctx, fn) => context.with(ctx, fn),
      getMetadata(ctx) {
        const carrier: Record<string, string> = {}
        propagation.inject(ctx, carrier)
        return JSON.stringify(carrier)
      },
      fromMetadata(activeContext, metadata) {
        try {
          return propagation.extract(activeContext, JSON.parse(metadata) as Record<string, string>)
        } catch {
          return activeContext
        }
      },
    },
    meter: metrics.getMeter('ustoz-yordamchisi-bullmq'),
  }
}

function toOtelSpanKind(kind: number | undefined): SpanKind {
  switch (kind) {
    case 3:
      return SpanKind.PRODUCER
    case 4:
      return SpanKind.CONSUMER
    default:
      return SpanKind.INTERNAL
  }
}
