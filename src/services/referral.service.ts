import User from '../models/users.models.ts';
import { generateReferralCode, referralCode} from '../utils/code.ts';
import { emailQueue } from '../lib/queue.ts';
import { logger } from '../lib/logger.ts';

export const findByEmail = (email: string) => User.findOne({ email });

export type CreateReferralCodeInput = {
  firstname: string;
  email: string;
  idempotencyKey: string;
};

export const createReferralCode = async (
  { firstname, email, idempotencyKey }: CreateReferralCodeInput,
) => {
  try {
    const existingUser = await findByEmail(email);
    const idKey = await User.findOne({ idempotent_key: idempotencyKey });

    if (idKey) {
      return { status: 409, success: false, message: 'Duplicate request' };
    };
    logger.info({ email}, 'duplicate request check passed');

    if (existingUser) {
      if (existingUser.referral_code && !existingUser.referral_email_sent) {
        const job = await emailQueue.add('send-referral-code', {
          firstname: existingUser.firstname,
          email,
          code: existingUser.referral_code,
        });
        logger.info({ jobId: job.id }, 'send-referral-code re-enqueued for existing user');
      }

      return {
        status: 200,
        success: false,
        referral_code: existingUser.referral_code,
      };
    }

    const referral_code = referralCode(firstname);
    const newUser = await User.create({
      firstname,
      email,
      referral_code,
      idempotent_key: idempotencyKey,
    })
    // job to worker
    const job = await emailQueue.add('send-referral-code', { firstname: firstname, email, code: referral_code });
    logger.info({ jobId: job.id }, 'send-referral-code enqueued');

    return {
      status: 201,
      success: true,
      message: 'User registered Successfully',
      referral_code,
      newUser,
    };
  } catch (error) {
    logger.error({ err: error, email }, 'createReferralCode failed');
    throw error;
  }
}
