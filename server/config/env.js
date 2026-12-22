require('dotenv').config()

const requiredEnvVars = [
  'NODE_ENV',
  'PORT',
  'MONGODB_URI',
  'CORS_ORIGIN',
]

const optionalEnvVars = [
  'LOG_LEVEL',
  'RATE_LIMIT_WINDOW_MS',
  'RATE_LIMIT_MAX_REQUESTS',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
]

function validateEnv() {
  const missing = []
  const present = []

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missing.push(envVar)
    } else {
      present.push(envVar)
    }
  }

  if (missing.length > 0) {
    console.warn('⚠️  Missing required environment variables:')
    missing.forEach((v) => console.warn(`   - ${v}`))
    console.warn('   Using defaults for development. Set these in .env for production.')
  }

  return {
    valid: missing.length === 0,
    missing,
    present,
  }
}

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3001,
  mongodb: {
    uri: process.env.MONGODB_URI || '',
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    refreshSecret: process.env.JWT_REFRESH_SECRET || '',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  },
  logLevel: process.env.LOG_LEVEL || 'info',
}

module.exports = {
  config,
  validateEnv,
}