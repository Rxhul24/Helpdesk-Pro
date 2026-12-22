import { useState, useEffect } from 'react'
import { buildUrl } from '../config/api'

export default function Health() {
  const [health, setHealth] = useState(null)
  const [ready, setReady] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchHealth = async () => {
    try {
      setLoading(true)
      setError(null)

      const [healthRes, readyRes] = await Promise.allSettled([
        fetch(buildUrl('/health')),
        fetch(buildUrl('/health/ready')),
      ])

      if (healthRes.status === 'fulfilled' && healthRes.value.ok) {
        setHealth(await healthRes.value.json())
      } else {
        setHealth({ status: 'error', message: 'Health check failed' })
      }

      if (readyRes.status === 'fulfilled' && readyRes.value.ok) {
        setReady(await readyRes.value.json())
      } else {
        setReady({ ready: false, message: 'Readiness check failed' })
      }
    } catch (err) {
      setError(err.message)
      setHealth({ status: 'error', message: err.message })
      setReady({ ready: false, message: err.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHealth()
  }, [])

  const statusColor = (status) => {
    switch (status) {
      case 'ok':
      case 'healthy':
        return 'text-green-600 dark:text-green-400'
      case 'degraded':
        return 'text-yellow-600 dark:text-yellow-400'
      case 'error':
      case 'unhealthy':
        return 'text-red-600 dark:text-red-400'
      default:
        return 'text-gray-600 dark:text-gray-400'
    }
  }

  const readyColor = (ready) => ready ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">System Health</h1>

      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-red-700 dark:text-red-300">Error: {error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">🏥</span>
            Health Check
          </h3>
          {loading ? (
            <div className="flex items-center gap-2 text-gray-500">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Checking...
            </div>
          ) : health ? (
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Status</dt>
                <dd className={`font-medium ${statusColor(health.status)}`}>
                  {health.status?.toUpperCase() || 'UNKNOWN'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Uptime</dt>
                <dd className="font-mono text-gray-900 dark:text-white">
                  {health.uptime ? `${Math.floor(health.uptime)}s` : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Environment</dt>
                <dd className="font-mono text-gray-900 dark:text-white">
                  {health.environment || 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Timestamp</dt>
                <dd className="font-mono text-gray-900 dark:text-white">
                  {health.timestamp ? new Date(health.timestamp).toLocaleString() : 'N/A'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-red-600 dark:text-red-400">Failed to fetch health data</p>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">⚡</span>
            Readiness Check
          </h3>
          {loading ? (
            <div className="flex items-center gap-2 text-gray-500">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Checking...
            </div>
          ) : ready ? (
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Ready</dt>
                <dd className={`font-medium ${readyColor(ready.ready)}`}>
                  {ready.ready ? 'YES' : 'NO'}
                </dd>
              </div>
              {ready.checks && (
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Dependencies</dt>
                  <dd className="mt-2 space-y-1">
                    {Object.entries(ready.checks).map(([key, value]) => (
                      <div key={key} className="flex items-center gap-2 text-sm">
                        <span className={`w-2 h-2 rounded-full ${value ? 'bg-green-500' : 'bg-red-500'}`} />
                        <span className="capitalize">{key}</span>
                        <span className="text-gray-500 dark:text-gray-400">
                          {value ? 'Connected' : 'Disconnected'}
                        </span>
                      </div>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-red-600 dark:text-red-400">Failed to fetch readiness data</p>
          )}
        </div>
      </div>

      <button
        onClick={fetchHealth}
        disabled={loading}
        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? 'Refreshing...' : 'Refresh'}
      </button>
    </div>
  )
}