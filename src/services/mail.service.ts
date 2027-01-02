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
    let claimed  =false 
    try{
        const user = await User.findOneAndUpdate(
           { email, referral_email_sent: { $ne: true } },
  { $set: { referral_email_sent: true } },
  { returnDocument: 'after' },
        )
        if (!user) {
            logger.info({ email }, 'Referral email skipped (already sent or user missing)')
            return { success: true, status:409 ,message: 'already sent' }
        }
        claimed  =true
        await sendMail (
            email,
             'Your Referral Code :)',
            `<h1>Hi ${escapeHtml(firstname)}</h1> <p>Your referral code is <strong>${escapeHtml(code)}</strong></p>`
        )

        logger.info({ status:200 }, 'Referral code sent successfully')

        return{
            status: 200,
            success:true,
            message: 'Referral code sent successfully' 
        }
    }catch(error){
         if (claimed) {
      await User.updateOne({ email }, { $set: { referral_email_sent: false } }).catch((rollbackError) => {
        logger.error({ err: rollbackError }, 'Failed to release referral claim')
      })
    }
        logger.error({ err: error }, 'sendReferralCode failed')
        throw error
    }
}
