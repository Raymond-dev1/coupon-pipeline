import './config/env.ts'
import { captureError, flushObservability } from './config/observability.ts'
import express from 'express'
import http from 'http'
import { pinoHttp } from 'pino-http'
import { startWorker } from './workers/email.worker.ts'
import { connectDB, isMongoReady } from './config/db.config.ts'
import routes from './routes/index.routes.ts'
import { emailQueue } from './lib/queue.ts'
import { connection, isRedisReady } from './lib/redis.ts'
import { registerShutdown } from './lib/shutdown.ts'
import { logger } from './lib/logger.ts'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.ts'

try {
  await connectDB()
} catch (error) {
  logger.fatal({ err: error }, 'Failed to connect to MongoDB')
  captureError(error, { phase: 'startup' })
  await flushObservability()
  process.exit(1)
}

const worker = process.env.RUN_WORKER === 'false' ? undefined : startWorker()

const app: express.Application = express()
app.use(pinoHttp({ logger }))
app.use(express.json())

const PORT = process.env.PORT
const server = http.createServer(app)

app.use('/api', routes)

app.get('/', function (_req, res) {
  res.send('this route works')
})

app.get('/health', function (_req, res) {
  res.json({ status: 'ok', timestamp: new Date() })
})

app.get('/ready', async function (_req, res) {
  const mongo = isMongoReady()
  const redis = await isRedisReady()
  const ready = mongo && redis
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not-ready', mongo, redis })
})

app.use(notFoundHandler)
app.use(errorHandler)

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection')
  captureError(reason, { phase: 'unhandledRejection' })
})

process.on('uncaughtException', async (error) => {
  logger.fatal({ err: error }, 'Uncaught exception')
  captureError(error, { phase: 'uncaughtException' })
  await flushObservability()
  process.exit(1)
})

server.listen(PORT, () => {
  logger.info({ port: PORT }, 'Server is running')
})

registerShutdown({ server, worker, queue: emailQueue, redis: connection })
