console.log('Email worker file loaded')

import {Worker } from 'bullmq'
import { connection}  from  "../lib/redis.ts" 
import {sendReferralCode} from "../services/mail.service.ts"
import {createReferralCode} from "../services/referral.service.ts"
import {serviceError} from "../utils/error.ts"

import type { CreateReferralCodeInput } from "../services/referral.service.ts"

export function startWorker(): Worker{
  const EmailWorker  = new Worker ('email', async (job) => {
    const {name, email, idempotencyKey, code} =job.data
        switch(job.name){
        case 'send-referral-code':
             await sendReferralCode ({name, email, code})
            console.log('sendReferralCode job processed')
            break;
        case 'create-referral-code':
            const result = await createReferralCode ({firstname:name, email, idempotencyKey} as CreateReferralCodeInput)
            serviceError(result.message, result.status)
            console.log('createReferralCode job processed')
            break;
            default:
              throw new Error(`Unknown job name: : ${job.name}`);
        }

}, {connection}
)


EmailWorker.on("completed", (job  ) => {
  console.log(`job ${job.id} completed successfully`);
});

EmailWorker.on("failed", (job, err) => {
  console.log(`job ${job?.id} failed ${err.message}`);
});
return EmailWorker
}


// registerShutdown({ worker: EmailWorker, redis: connection })
