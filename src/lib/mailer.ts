import '../config/env.ts'
import { logger } from './logger.ts'

const RESEND_API_KEY = process.env.RESEND_API_KEY!
const RESEND_TIMEOUT_MS = Number(process.env.RESEND_TIMEOUT_MS ?? 10_000)

export const sendMail = async (to: string, subject: string, html: string) => {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: 'Ray <onboarding@resend.dev>',
      to,
      subject,
      html
    }),
    signal: AbortSignal.timeout(RESEND_TIMEOUT_MS)
  })

  const text = await res.text()

  if (!res.ok) {
    logger.error({ status: res.status, body: text }, 'Resend request failed')
    throw new Error(`Failed to send email (${res.status})`)
  }

  if (!text) return null

  try {
    const data = JSON.parse(text) as { id?: string }
    logger.info({ emailId: data.id }, 'Email sent')
    return data
  } catch {
    return null
  }
}
