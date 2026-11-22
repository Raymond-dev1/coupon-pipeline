import {Router} from 'express'
import webhookRoutes from '../routes/webhook.routes.ts'

const router:Router =Router()

router.use(webhookRoutes)


export default router