import User from '../models/users.models.ts';
import { generateReferralCode, referralCode} from '../utils/code.ts';
import { emailQueue } from '../lib/queue.ts';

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

    if (existingUser) {
      return {
        status: 200,
        success: false,
        referral_code: existingUser.referral_code,
        message:'User already exists'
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
    await emailQueue.add('send-referral-code', { name: firstname, email, code: referral_code });
    console.log('Referral code job added to queue');

    return {
      status: 201,
      success: true,
      message: 'User registered Successfully',
      referral_code,
      newUser,
    };
  } catch (error) {
    console.error('Error in createReferralCode', error);
    return { status: 500, success: false, message: 'internal server error' };
  }
}

