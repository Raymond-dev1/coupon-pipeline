import './config/env.ts'
import {startWorker} from "./workers/email.worker.ts"
import express from 'express'
import http from 'http';
import {connectDB} from './config/db.config.ts'
import routes from './routes/index.routes.ts'
import { emailQueue } from './lib/queue.ts'
import { connection } from './lib/redis.ts'
import { registerShutdown } from './lib/shutdown.ts'


await connectDB()

const worker = process.env.RUN_WORKER === 'false'
  ? undefined
  : startWorker()
  console.log('Worker started')


const app: express.Application =express()
app.use(express.json())

const PORT = process.env.PORT
const  server =http.createServer(app) 


app.use ('/api', routes)
// https://coupon-pipeline-server.onrender.com/api/referral/webhook


app.get("/",function(req:any, res:any){
    res.send("this route works")
})


app.get("/health",function(req:any, res:any){
    res.json({ status: 'ok', timestamp: new Date() })
})

server.listen(PORT , () => {
    console.log(`Server is running on ${PORT}` )
})

registerShutdown({ server, worker, queue: emailQueue, redis: connection })