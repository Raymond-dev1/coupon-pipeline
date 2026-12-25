import * as Sentry from '@sentry/node'
import { logger } from '../lib/logger.ts'

const dsn = process.env.SENTRY_DSN

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
    tracesSampleRate: 0,
  })
  logger.info('Sentry initialized')
}

export function captureError(error: unknown, context?: Record<string, unknown>): void {
  if (!dsn) return
  if (context) Sentry.captureException(error, { extra: context })
  else Sentry.captureException(error)
}

export async function flushObservability(): Promise<void> {
  if (!dsn) return
  await Sentry.close(2000)
}
