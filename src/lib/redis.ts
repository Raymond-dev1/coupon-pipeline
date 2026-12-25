import { Redis } from 'ioredis'
import { logger } from './logger.ts'

export const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
})

connection.on('error', (err) => logger.error({ err }, 'Redis error'))
connection.on('connect', () => logger.info('Redis connected'))

export async function isRedisReady(timeoutMs = 1000): Promise<boolean> {
  if (connection.status !== 'ready') return false
  try {
    return await Promise.race([
      connection.ping().then(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs)),
    ])
  } catch {
    return false
  }
}
