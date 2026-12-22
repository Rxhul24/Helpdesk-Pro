const express = require('express')
const database = require('../config/database')
const { config } = require('../config/env')

const router = express.Router()

const startTime = Date.now()

function getUptime() {
  return Math.floor((Date.now() - startTime) / 1000)
}

router.get('/', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    uptime: getUptime(),
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  })
})

router.get('/ready', async (req, res) => {
  const dbStatus = database.getConnectionStatus()
  const dbReady = database.isReady()

  const checks = {
    database: dbReady,
  }

  const allReady = Object.values(checks).every((check) => check === true)

  const statusCode = allReady ? 200 : 503

  res.status(statusCode).json({
    success: allReady,
    ready: allReady,
    checks,
    timestamp: new Date().toISOString(),
  })
})

module.exports = router