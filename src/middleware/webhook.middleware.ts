import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { logger } from '../lib/logger.ts'

export const referralSchema = z.object({
  firstname: z.string({ error: 'firstname is required' }).trim().min(1, 'firstname is required'),
  email: z
    .string({ error: 'email is required' })
    .trim()
    .toLowerCase()
    .email('a valid email is required'),
  form_response: z
    .object({ 
      token:z
      .string({error: 'token is required'})
      .trim()
      .min(1, 'form response is required'),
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
