import { Router } from 'express'
import { emailQueue } from '../lib/queue.ts'
import { validateReferralCodeRequest } from '../middleware/webhook.middleware.ts'
import { logger } from '../lib/logger.ts'

const router: Router = Router()

router.post('/referral/webhook', validateReferralCodeRequest, async (req, res, next) => {
  try {
    
    res.status(200).json({ message: 'Webhook received successfully' })
    
    const { token, answers } = req.body.form_response

    const firstname = answers.find((answer: any) => answer.field?.ref === 'first_name')?.text
    const email = answers
      .find((answer: any) => answer.field?.ref === 'email_address')
      ?.email?.toLowerCase()

    if (!firstname || !email) {
      res.status(400).json({
        success: false,
        message: 'firstname and email answers are required',
      })
      return
    }

    const job = await emailQueue.add('create-referral-code', {
      firstname,
      email,
      idempotencyKey: token,
    })
    logger.info({ jobId: job.id }, 'create-referral-code enqueued')

    res.status(200).json({ message: 'Webhook received successfully' })
  } catch (error) {
    next(error)
  }
})

export default router
