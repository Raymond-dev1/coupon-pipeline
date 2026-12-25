import type { Server } from 'node:http'
import type { Redis } from 'ioredis'
import mongoose from 'mongoose'
import { logger } from './logger.ts'
import { flushObservability } from '../config/observability.ts'

type Closeable = { close: () => Promise<void> }

type ShutdownOptions = {
  server?: Server | undefined
  worker?: Closeable | undefined
  queue?: Closeable | undefined
  redis?: Redis | undefined
  timeoutMs?: number | undefined
}

export function registerShutdown(options: ShutdownOptions): void {
  let shuttingDown = false

  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return
    shuttingDown = true
    logger.info(`${signal} received, shutting down`)

    const force = setTimeout(() => {
      logger.error('Shutdown timed out, forcing exit')
      process.exit(1)
    }, options.timeoutMs ?? 25_000)
    force.unref()

    try {
      if (options.server) {
        const server = options.server
        const closed = new Promise<void>((resolve) => server.close(() => resolve()))
        server.closeIdleConnections()
        await closed
      }

      if (options.worker) await options.worker.close()
      if (options.queue) await options.queue.close()

      if (options.redis) {
        try {
          await options.redis.quit()
        } catch {
          options.redis.disconnect()
        }
      }

      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false)
      }
      clearTimeout(force)
      await flushObservability()
      process.exit(0)
    } catch (error) {
      logger.error({ err: error }, 'Error during shutdown')
      process.exit(1)
    }
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'))
  process.on('SIGINT', () => void shutdown('SIGINT'))
}
