import express from 'express'
import dotenv from 'dotenv';
import http from 'http';
import {connectDB} from './config/db.config.ts'
import routes from './routes/index.routes.ts'

dotenv.config()
await connectDB()

const app: express.Application =express()
app.use(express.json())

const PORT = process.env.PORT
const  server =http.createServer(app) 


app.use ('/api', routes)

app.get("/",function(req:any, res:any){
    res.send("this route works")
})


app.get("/health",function(req:any, res:any){
    res.json({ status: 'ok', timestamp: new Date() })
})

server.listen(PORT , () => {
    console.log(`Server is running on ${PORT}` )
})