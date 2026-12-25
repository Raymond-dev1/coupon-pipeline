import type { ErrorRequestHandler, RequestHandler } from 'express'
import { logger } from '../lib/logger.ts'
import { captureError } from '../config/observability.ts'

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ success: false, message: 'Not found' })
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err)
    return
  }

  logger.error({ err, method: req.method, path: req.path }, 'Request failed')
  captureError(err, { method: req.method, path: req.path })
  res.status(500).json({ success: false, message: 'Internal server error' })
}
