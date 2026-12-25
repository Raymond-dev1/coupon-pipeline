import './env.ts'
import mongoose from 'mongoose'
import { logger } from '../lib/logger.ts'

export const connectDB = async (): Promise<void> => {
  try {
    await mongoose.connect(process.env.DATABASE_URL!)
    logger.info('MongoDB connected')
  } catch (error) {
    logger.error({ err: error }, 'MongoDB connection error')
    throw error
  }
}

export const isMongoReady = (): boolean => mongoose.connection.readyState === 1
