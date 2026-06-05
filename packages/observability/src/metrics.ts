import { metrics } from '@opentelemetry/api'

const meter = metrics.getMeter('ustoz-yordamchisi')

const aiRequestDuration = meter.createHistogram('ai_request_duration_ms', { unit: 'ms' })
const aiTokens = meter.createCounter('ai_tokens_consumed_total', { unit: '{token}' })
const aiCost = meter.createCounter('ai_estimated_cost_usd_total', { unit: 'USD' })
const bullMqJobDuration = meter.createHistogram('bullmq_job_duration_ms', { unit: 'ms' })
const bullMqDeadLetter = meter.createCounter('bullmq_dead_letter_total', { unit: '{job}' })
const scribeAudioChunk = meter.createCounter('scribe_audio_chunk_total', { unit: '{chunk}' })
const scribeAudioChunkDrop = meter.createCounter('scribe_audio_chunk_drop_total', { unit: '{chunk}' })

const gauges = {
  scribeActiveSessions: 0,
  dbPoolInUse: 0,
  dbPoolLimit: 10,
  redisOpsPerSecond: 0,
  presenceCount: 0,
}

meter
  .createObservableGauge('scribe_active_sessions', { unit: '{session}' })
  .addCallback((result) => result.observe(gauges.scribeActiveSessions))
meter
  .createObservableGauge('db_pool_in_use', { unit: '{connection}' })
  .addCallback((result) => result.observe(gauges.dbPoolInUse))
meter
  .createObservableGauge('db_pool_limit', { unit: '{connection}' })
  .addCallback((result) => result.observe(gauges.dbPoolLimit))
meter
  .createObservableGauge('redis_ops_per_second', { unit: '{operation}/s' })
  .addCallback((result) => result.observe(gauges.redisOpsPerSecond))
meter
  .createObservableGauge('presence_count', { unit: '{connection}' })
  .addCallback((result) => result.observe(gauges.presenceCount))

export function recordAiRequest(args: {
  feature: string
  model: string
  status: 'success' | 'error'
  durationMs: number
  inputTokens: number
  outputTokens: number
  estimatedCostUsd: number
}): void {
  const labels = { feature: args.feature, model: args.model, status: args.status }
  aiRequestDuration.record(args.durationMs, labels)
  aiTokens.add(args.inputTokens, { feature: args.feature, kind: 'input' })
  aiTokens.add(args.outputTokens, { feature: args.feature, kind: 'output' })
  aiCost.add(args.estimatedCostUsd, { feature: args.feature })
}

export function recordBullMqJobDuration(queue: string, status: 'success' | 'error', durationMs: number): void {
  bullMqJobDuration.record(durationMs, { queue, status })
}

export function recordBullMqDeadLetter(queue: string, reason: string): void {
  bullMqDeadLetter.add(1, { queue, reason })
}

export function recordScribeAudioChunk(): void {
  scribeAudioChunk.add(1)
}

export function recordScribeAudioChunkDrop(reason: string): void {
  scribeAudioChunkDrop.add(1, { reason })
}

export function setBackendGaugeValues(values: Partial<typeof gauges>): void {
  Object.assign(gauges, values)
}
