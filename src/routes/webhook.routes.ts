import { Router } from 'express'
import { emailQueue } from '../lib/queue.ts'
import { validateReferralCodeRequest } from '../middleware/webhook.middleware.ts'
import { logger } from '../lib/logger.ts'

const router: Router = Router()

router.post('/referral/webhook', validateReferralCodeRequest, async (req, res, next) => {
  try {
    const {form_response} = req.body

    const {answers } = form_response
     
    let firstname  = answers[0]?.text?.trim() 
    let email = answers[1]?.email?.trim().toLowerCase()

    const job = await emailQueue.add('create-referral-code', {
      firstname,
      email,
      idempotencyKey:form_response.token,
    })
    logger.info({ jobId: job.id }, 'create-referral-code enqueued')

    res.status(200).json({ message: 'Webhook received successfully' })
  } catch (error) {
    next(error)
  }
})

export default router
