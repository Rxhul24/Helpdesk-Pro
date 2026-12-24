const express = require('express')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const corsMiddleware = require('./middleware/cors')
const errorHandler = require('./middleware/errorHandler')
const notFound = require('./middleware/notFound')
const healthRoutes = require('./routes/health')
const authRoutes = require('./src/routes/auth')
const { config } = require('./config/env')

const app = express()

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}))

app.use(corsMiddleware)

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use(cookieParser(config.csrf.secret))

app.use((req, res, next) => {
  req.requestTime = new Date().toISOString()
  req.isProduction = config.nodeEnv === 'production'
  next()
})

app.use('/api/v1/health', healthRoutes)
app.use('/api/v1/auth', authRoutes)

app.get('/api/v1', (req, res) => {
  res.json({
    success: true,
    name: 'HelpDesk Pro API',
    version: '1.0.0',
    documentation: '/api/v1/health',
  })
})

app.use(notFound)
app.use(errorHandler)

module.exports = app