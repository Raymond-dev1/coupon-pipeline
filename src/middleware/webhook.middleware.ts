import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { logger } from '../lib/logger.ts'

export const referralSchema = z.object({
  form_response: z
    .object({ 
      token:z
      .string({error: 'token is required'})
      .trim()
      .min(1, 'form response is required'),

      answers: z
        .array(z
          .object(
          {
            text:z
            .string({error: 'firstname is required'})
            .trim(),

            email:z.email({error: 'a valid email is required'})
            .trim()
          }
        ))
        .min(2, 'at least 2 answers are required')
}),
})

export type ReferralPayload = z.infer<typeof referralSchema>

export function validateReferralCodeRequest(req: Request, res: Response, next: NextFunction): void {
  const result = referralSchema.safeParse(req.body)

  if (!result.success) {
    logger.error({ error: result.error.issues[0]?.message }, 'Invalid request body')
    res.status(400).json({
      success: false,
      message: result.error.issues[0]?.message ?? 'invalid request body',
    })
    return
  }

  req.body = result.data
  next()
}
