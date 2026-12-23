const request = require('supertest')
const app = require('../app')

describe('Health Endpoints', () => {
  describe('GET /api/v1/health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.status).toBe('ok')
      expect(typeof response.body.uptime).toBe('number')
      expect(response.body.environment).toBeDefined()
      expect(response.body.timestamp).toBeDefined()
    })
  })

  describe('GET /api/v1/health/ready', () => {
    it('should return readiness status (may be 200 or 503 depending on DB)', async () => {
      const response = await request(app)
        .get('/api/v1/health/ready')

      // Accept both 200 (ready) and 503 (not ready) as valid responses
      expect([200, 503]).toContain(response.status)

      expect(response.body.success).toBeDefined()
      expect(response.body.ready).toBeDefined()
      expect(response.body.checks).toBeDefined()
      expect(response.body.timestamp).toBeDefined()

      // If ready is true, status should be 200
      if (response.body.ready === true) {
        expect(response.status).toBe(200)
      }
      // If ready is false, status should be 503
      if (response.body.ready === false) {
        expect(response.status).toBe(503)
      }
    })
  })

  describe('GET /api/v1', () => {
    it('should return API info', async () => {
      const response = await request(app)
        .get('/api/v1')
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.name).toBe('HelpDesk Pro API')
    })
  })
})