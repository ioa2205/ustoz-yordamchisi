export { createLogger } from './logger.js'
export { initSentry } from './sentry.js'
export { initOtel, shutdownOtel } from './otel.js'
export { createBullMqTelemetry } from './bullmq.js'
export {
  recordAiRequest,
  recordBullMqDeadLetter,
  recordBullMqJobDuration,
  recordScribeAudioChunk,
  recordScribeAudioChunkDrop,
  setBackendGaugeValues,
} from './metrics.js'
