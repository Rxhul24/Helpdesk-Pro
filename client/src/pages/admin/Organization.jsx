import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function AdminOrganization() {
  const { organization, user } = useAuth();
  const [formData, setFormData] = useState({
    name: organization?.name || '',
    slug: organization?.slug || '',
    domain: organization?.domain || '',
    timezone: organization?.settings?.timezone || 'UTC',
    allowCustomerRegistration: organization?.settings?.allowCustomerRegistration || false,
    defaultTicketPriority: organization?.settings?.defaultTicketPriority || 'medium',
    slaEnabled: organization?.settings?.slaEnabled || false,
    slaFirstResponseMinutes: organization?.settings?.slaFirstResponseMinutes || 60,
    slaResolutionMinutes: organization?.settings?.slaResolutionMinutes || 480,
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api/v1'}/organization`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData),
      });
      if (response.ok) {
        setMessage({ type: 'success', text: 'Organization settings updated successfully' });
      } else {
        const data = await response.json();
        setMessage({ type: 'error', text: data.error || 'Failed to update settings' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to update settings' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Organization Settings</h1>
        <p className="text-gray-600 dark:text-gray-400">Configure your organization details and preferences</p>
      </div>

      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Basic Information</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {message && (
            <div className={`px-4 py-3 rounded-lg text-sm ${
              message.type === 'success'
                ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800'
                : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
            }`}>
              {message.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Organization Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="slug" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Organization Slug
              </label>
              <div className="relative mt-1">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                  <span className="text-sm font-mono">helpdesk.</span>
                </span>
                <input
                  id="slug"
                  name="slug"
                  type="text"
                  value={formData.slug}
                  onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value.toLowerCase() }))}
                  className="block w-full pl-24 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Your organization URL: <span className="font-mono">helpdesk.{formData.slug || 'your-org'}.com</span>
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="domain" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Custom Domain (Optional)
            </label>
            <input
              id="domain"
              name="domain"
              type="text"
              value={formData.domain}
              onChange={(e) => setFormData(prev => ({ ...prev, domain: e.target.value }))}
              placeholder="support.yourcompany.com"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Configure a custom domain for your helpdesk (requires DNS setup)</p>
          </div>

          <div>
            <label htmlFor="timezone" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Timezone
            </label>
            <select
              id="timezone"
              name="timezone"
              value={formData.timezone}
              onChange={(e) => setFormData(prev => ({ ...prev, timezone: e.target.value }))}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="UTC">UTC</option>
              <option value="America/New_York">Eastern Time (US & Canada)</option>
              <option value="America/Chicago">Central Time (US & Canada)</option>
              <option value="America/Denver">Mountain Time (US & Canada)</option>
              <option value="America/Los_Angeles">Pacific Time (US & Canada)</option>
              <option value="Europe/London">London</option>
              <option value="Europe/Paris">Paris</option>
              <option value="Europe/Berlin">Berlin</option>
              <option value="Asia/Tokyo">Tokyo</option>
              <option value="Asia/Shanghai">Shanghai</option>
              <option value="Australia/Sydney">Sydney</option>
            </select>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Registration Settings</h3>
            <div className="flex items-center">
              <input
                id="allowCustomerRegistration"
                name="allowCustomerRegistration"
                type="checkbox"
                checked={formData.allowCustomerRegistration}
                onChange={(e) => setFormData(prev => ({ ...prev, allowCustomerRegistration: e.target.checked }))}
                className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
              />
              <label htmlFor="allowCustomerRegistration" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                Allow customer self-registration
              </label>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">When enabled, customers can create their own accounts on your helpdesk portal.</p>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Default Ticket Priority</h3>
            <select
              id="defaultTicketPriority"
              name="defaultTicketPriority"
              value={formData.defaultTicketPriority}
              onChange={(e) => setFormData(prev => ({ ...prev, defaultTicketPriority: e.target.value }))}
              className="block w-full max-w-xs px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">SLA Settings</h3>
            <div className="flex items-center">
              <input
                id="slaEnabled"
                name="slaEnabled"
                type="checkbox"
                checked={formData.slaEnabled}
                onChange={(e) => setFormData(prev => ({ ...prev, slaEnabled: e.target.checked }))}
                className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
              />
              <label htmlFor="slaEnabled" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                Enable SLA tracking
              </label>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">When enabled, tickets will be tracked against SLA targets.</p>

            {formData.slaEnabled && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="slaFirstResponseMinutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    First Response Target (minutes)
                  </label>
                  <input
                    id="slaFirstResponseMinutes"
                    name="slaFirstResponseMinutes"
                    type="number"
                    min="1"
                    max="10080"
                    value={formData.slaFirstResponseMinutes}
                    onChange={(e) => setFormData(prev => ({ ...prev, slaFirstResponseMinutes: parseInt(e.target.value) || 60 }))}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="slaResolutionMinutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Resolution Target (minutes)
                  </label>
                  <input
                    id="slaResolutionMinutes"
                    name="slaResolutionMinutes"
                    type="number"
                    min="1"
                    max="43200"
                    value={formData.slaResolutionMinutes}
                    onChange={(e) => setFormData(prev => ({ ...prev, slaResolutionMinutes: parseInt(e.target.value) || 480 }))}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <svg className="animate-spin -ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}