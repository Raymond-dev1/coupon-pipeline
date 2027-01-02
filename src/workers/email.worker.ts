import { Worker } from 'bullmq'
import { connection } from '../lib/redis.ts'
import { sendReferralCode } from '../services/mail.service.ts'
import { createReferralCode } from '../services/referral.service.ts'
import { logger } from '../lib/logger.ts'
import { captureError } from '../config/observability.ts'

import type { CreateReferralCodeInput } from '../services/referral.service.ts'

export function startWorker(): Worker {
  logger.info('email worker started')
  const EmailWorker = new Worker('email', async (job) => {
    const { firstname, email, idempotencyKey, code } = job.data
    try {
      switch (job.name) {
        case 'send-referral-code':
          await sendReferralCode({ firstname, email, code })
          logger.debug({ jobId: job.id }, 'sendReferralCode job processed')
          break
        case 'create-referral-code':
          await createReferralCode({ firstname, email, idempotencyKey } as CreateReferralCodeInput)
          logger.debug({ jobId: job.id }, 'createReferralCode job processed')
          break
        default:
          throw new Error(`Unknown job name: : ${job.name}`)
      }
    } catch (error) {
      logger.error({ err: error, jobId: job.id, jobName: job.name }, 'Job failed')
      captureError(error, { jobId: job.id, jobName: job.name })
      throw error
    }
  }, { connection })

  EmailWorker.on('completed', (job) => {
    logger.info({ jobId: job.id }, 'Job completed')
  })

  EmailWorker.on('failed', (job, err) => {
    logger.error(
      { err, jobId: job?.id, jobName: job?.name, attemptsMade: job?.attemptsMade },
      'Job failed',
    )
    captureError(err, { jobId: job?.id, jobName: job?.name })
  })

  return EmailWorker
}
