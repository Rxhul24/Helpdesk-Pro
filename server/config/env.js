require('dotenv').config()

function validateEnv() {
  const missing = []
  const present = []
  const securityErrors = []

  // Check required env vars (MONGODB_URI is optional in development)
  const requiredEnvVars = ['NODE_ENV', 'PORT', 'CORS_ORIGIN']
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missing.push(envVar)
    } else {
      present.push(envVar)
    }
  }

  // Check optional env vars
  const optionalEnvVars = [
    'LOG_LEVEL',
    'RATE_LIMIT_WINDOW_MS',
    'RATE_LIMIT_MAX_REQUESTS',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'CSRF_SECRET',
    'BCRYPT_COST',
    'IDENTITY_SECRET',
    'MONGODB_URI',  // Optional in development, required in production
  ]
  for (const envVar of optionalEnvVars) {
    if (process.env[envVar]) {
      present.push(envVar)
    }
  }

  // Security config validation - runs in ALL environments
  // Validate JWT_SECRET if provided
  if (process.env.JWT_SECRET) {
    if (process.env.JWT_SECRET.length < 32) {
      securityErrors.push('JWT_SECRET must be at least 32 characters')
    }
  }

  // Validate JWT_REFRESH_SECRET if provided
  if (process.env.JWT_REFRESH_SECRET) {
    if (process.env.JWT_REFRESH_SECRET.length < 32) {
      securityErrors.push('JWT_REFRESH_SECRET must be at least 32 characters')
    }
  }

  // Validate CSRF_SECRET if provided
  if (process.env.CSRF_SECRET) {
    if (process.env.CSRF_SECRET.length < 32) {
      securityErrors.push('CSRF_SECRET must be at least 32 characters')
    }
  }

  // Validate IDENTITY_SECRET if provided - must be canonical Base64 representing exactly 32 bytes
  if (process.env.IDENTITY_SECRET) {
    try {
      const decoded = Buffer.from(process.env.IDENTITY_SECRET, 'base64')
      if (decoded.length !== 32) {
        securityErrors.push('IDENTITY_SECRET must decode to exactly 32 bytes (base64-encoded 32-byte key)')
      }
      // Validate canonical Base64 (no padding chars except at end, no non-base64 chars)
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(process.env.IDENTITY_SECRET)) {
        securityErrors.push('IDENTITY_SECRET must be valid canonical Base64')
      }
    } catch {
      securityErrors.push('IDENTITY_SECRET must be valid Base64')
    }
  }

  // Validate BCRYPT_COST if provided - strict integer in range 4-15
  if (process.env.BCRYPT_COST !== undefined && process.env.BCRYPT_COST !== '') {
    const costStr = process.env.BCRYPT_COST.trim()
    // Must be a valid integer string (no decimals, no extra chars)
    if (!/^\d+$/.test(costStr)) {
      securityErrors.push('BCRYPT_COST must be an integer between 4 and 15')
    } else {
      const cost = parseInt(costStr, 10)
      if (cost < 4 || cost > 15) {
        securityErrors.push('BCRYPT_COST must be an integer between 4 and 15')
      }
    }
  }

  // Check security errors - fail in ALL environments if malformed values supplied
  if (securityErrors.length > 0) {
    console.error('❌ Invalid security configuration:')
    securityErrors.forEach((e) => console.error(`   - ${e}`))
    return { valid: false, missing: [], present: [], errors: securityErrors }
  }

  // Production-specific required vars
  const productionRequiredEnvVars = [
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'CSRF_SECRET',
    'IDENTITY_SECRET',
    'MONGODB_URI',
  ]

  const isProduction = process.env.NODE_ENV === 'production'
  const productionMissing = []

  if (isProduction) {
    for (const envVar of productionRequiredEnvVars) {
      if (!process.env[envVar]) {
        productionMissing.push(envVar)
      }
    }
    if (productionMissing.length > 0) {
      console.error('❌ Missing required production environment variables:')
      productionMissing.forEach((v) => console.error(`   - ${v}`))
      return { valid: false, missing: productionMissing, present: [], errors: [] }
    }
  } else {
    // Development mode - warn about missing auth secrets and MongoDB URI but allow startup
    const authSecrets = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'CSRF_SECRET', 'IDENTITY_SECRET']
    const devMissing = authSecrets.filter(v => !process.env[v])
    if (devMissing.length > 0) {
      console.warn('⚠️  Missing authentication secrets (development mode):')
      devMissing.forEach((v) => console.warn(`   - ${v}`))
      console.warn('   Authentication will not work without these secrets.')
    }

    if (!process.env.MONGODB_URI) {
      console.warn('⚠️  MONGODB_URI not set. Database connection will be skipped.')
    }
  }

  if (missing.length > 0) {
    console.warn('⚠️  Missing required environment variables:')
    missing.forEach((v) => console.warn(`   - ${v}`))
    if (!isProduction) {
      console.warn('   Using defaults for development. Set these in .env for production.')
    }
  }

  return {
    valid: missing.length === 0 && productionMissing.length === 0,
    missing: [...missing, ...productionMissing],
    present,
    errors: [],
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
    accessExpiresIn: process.env.ACCESS_TOKEN_TTL || '15m',
    refreshExpiresIn: process.env.REFRESH_TOKEN_TTL || '7d',
  },
  csrf: {
    secret: process.env.CSRF_SECRET || '',
  },
  bcrypt: {
    cost: (() => {
      if (process.env.BCRYPT_COST === undefined || process.env.BCRYPT_COST === '') {
        return 12
      }
      const costStr = process.env.BCRYPT_COST.trim()
      // Validation happens in validateEnv(), not here
      if (!/^\d+$/.test(costStr)) {
        return 12
      }
      const cost = parseInt(costStr, 10)
      if (cost < 4 || cost > 15) {
        return 12
      }
      return cost
    })(),
  },
  identity: {
    secret: process.env.IDENTITY_SECRET || '',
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