const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api/v1'

export const api = {
  baseURL: API_BASE_URL,
  endpoints: {
    health: '/health',
    healthReady: '/health/ready',
  },
}

export function buildUrl(endpoint) {
  return `${API_BASE_URL}${endpoint}`
}

export default api