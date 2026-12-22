import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div className="text-center">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-6">
          Welcome to HelpDesk Pro
        </h1>
        <p className="text-xl text-gray-600 dark:text-gray-300 mb-8">
          A modern, multi-tenant helpdesk solution built with React, Node.js, Express, and MongoDB.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Frontend</h3>
            <p className="text-gray-600 dark:text-gray-400">
              React 18 + Vite + Tailwind CSS + React Router
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Backend</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Node.js + Express + Mongoose + MongoDB
            </p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Architecture</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Modular Monolith with Multi-Tenant Isolation
            </p>
          </div>
        </div>
        <div className="space-x-4">
          <Link
            to="/health"
            className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Check System Health
          </Link>
          <Link
            href="/api/v1/health"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            API Health Endpoint
          </Link>
        </div>
      </div>
    </div>
  )
}