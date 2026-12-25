import  {sendMail } from "../lib/mailer.ts"
import User from "../models/users.models.ts"
import { escapeHtml } from "../utils/html.ts"
import { logger } from "../lib/logger.ts"

interface EmailInput {
    email:string,
    firstname:string,
    code:string
}


export const sendReferralCode = async ({firstname, email, code}: EmailInput) =>{
    try{
        await sendMail (
            email,
             'Your Referral Code :)',
            `<h1>Hi ${escapeHtml(firstname)}</h1> <p>Your referral code is <strong>${escapeHtml(code)}</strong></p>`
        )
        const claimed = await User.findOneAndUpdate(
           { email, referral_email_sent: { $ne: true } },
  { $set: { referral_email_sent: true } },
  { returnDocument: 'after' },
        )
        if (!claimed) return { success: true, status:409 ,message: 'already sent' }

        return{
            status: 200,
            success:true,
            message: 'Referral code sent successfully' 
        }
    }catch(error){
        logger.error({ err: error }, 'sendReferralCode failed')
        throw error
    }
}
