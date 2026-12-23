const app = require('./app')
const database = require('./config/database')
const { config, validateEnv } = require('./config/env')

let server = null

async function start() {
  // Explicit environment validation at startup
  const validation = validateEnv()
  if (!validation.valid) {
    console.error('❌ Environment validation failed. Server will not start.')
    process.exit(1)
  }

  try {
    await database.connect()

    server = app.listen(config.port, () => {
      console.log('\n🚀 Server started successfully')
      console.log(`   Environment: ${config.nodeEnv}`)
      console.log(`   Port: ${config.port}`)
      console.log(`   Health: http://localhost:${config.port}/api/v1/health`)
      console.log(`   Ready:  http://localhost:${config.port}/api/v1/health/ready\n`)
    })

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${config.port} is already in use`)
      } else {
        console.error('❌ Server error:', error)
      }
      process.exit(1)
    })

    return server
  } catch (error) {
    console.error('❌ Failed to start server:', error.message)
    process.exit(1)
  }
}

async function shutdown(signal) {
  console.log(`\n📴 Received ${signal}. Shutting down gracefully...`)

  if (server) {
    server.close(async () => {
      console.log('📴 HTTP server closed')
      await database.disconnect()
      console.log('📴 Graceful shutdown complete')
      process.exit(0)
    })

    setTimeout(() => {
      console.error('❌ Forced shutdown after timeout')
      process.exit(1)
    }, 10000)
  } else {
    await database.disconnect()
    process.exit(0)
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason)
  shutdown('UNHANDLED_REJECTION')
})

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error)
  shutdown('UNCAUGHT_EXCEPTION')
})

if (require.main === module) {
  start()
}

module.exports = { start, shutdown }