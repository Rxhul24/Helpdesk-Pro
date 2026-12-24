import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Register() {
  const navigate = useNavigate();
  const { register, loading: authLoading } = useAuth();

  const [formData, setFormData] = useState({
    organizationName: '',
    organizationSlug: '',
    adminEmail: '',
    adminPassword: '',
    adminConfirmPassword: '',
    adminFirstName: '',
    adminLastName: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const validateField = (name, value) => {
    switch (name) {
      case 'organizationName':
        if (!value.trim()) return 'Organization name is required';
        if (value.length < 2) return 'Must be at least 2 characters';
        if (value.length > 100) return 'Must be 100 characters or less';
        break;
      case 'organizationSlug':
        if (!value.trim()) return 'Organization slug is required';
        if (!/^[a-z0-9-]+$/.test(value)) return 'Only lowercase letters, numbers, and hyphens';
        if (value.length < 2) return 'Must be at least 2 characters';
        if (value.length > 50) return 'Must be 50 characters or less';
        break;
      case 'adminEmail':
        if (!value.trim()) return 'Email is required';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Invalid email format';
        break;
      case 'adminPassword':
        if (!value) return 'Password is required';
        if (value.length < 12) return 'Must be at least 12 characters';
        if (value.length > 128) return 'Must be 128 characters or less';
        break;
      case 'adminConfirmPassword':
        if (value !== formData.adminPassword) return 'Passwords do not match';
        break;
      case 'adminFirstName':
        if (!value.trim()) return 'First name is required';
        if (value.length > 50) return 'Must be 50 characters or less';
        break;
      case 'adminLastName':
        if (!value.trim()) return 'Last name is required';
        if (value.length > 50) return 'Must be 50 characters or less';
        break;
    }
    return '';
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    const fieldError = validateField(name, value);
    setFieldErrors(prev => ({ ...prev, [name]: fieldError }));
    if (error) setError('');
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    const fieldError = validateField(name, value);
    setFieldErrors(prev => ({ ...prev, [name]: fieldError }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const newFieldErrors = {};
    let hasErrors = false;

    Object.keys(formData).forEach(key => {
      const fieldError = validateField(key, formData[key]);
      if (fieldError) {
        newFieldErrors[key] = fieldError;
        hasErrors = true;
      }
    });

    if (hasErrors) {
      setFieldErrors(newFieldErrors);
      setError('Please fix the errors above');
      return;
    }

    setLoading(true);

    const result = await register({
      organizationName: formData.organizationName.trim(),
      organizationSlug: formData.organizationSlug.trim().toLowerCase(),
      adminEmail: formData.adminEmail.trim().toLowerCase(),
      adminPassword: formData.adminPassword,
      adminFirstName: formData.adminFirstName.trim(),
      adminLastName: formData.adminLastName.trim(),
    });

    if (result.success) {
      navigate('/dashboard', { replace: true });
    } else {
      if (result.error?.includes('slug')) {
        setFieldErrors(prev => ({ ...prev, organizationSlug: result.error }));
      } else if (result.error?.includes('email')) {
        setFieldErrors(prev => ({ ...prev, adminEmail: result.error }));
      } else {
        setError(result.error || 'Registration failed');
      }
    }
    setLoading(false);
  };

  const passwordRequirements = [
    { text: 'At least 12 characters', met: formData.adminPassword.length >= 12 },
    { text: 'Maximum 128 characters', met: formData.adminPassword.length <= 128 },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4 py-12">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <Link to="/" className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
            HelpDesk Pro
          </Link>
          <h2 className="mt-6 text-2xl font-bold text-gray-900 dark:text-white">
            Create your organization
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500">
              Sign in
            </Link>
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg text-sm" role="alert">
              {error}
            </div>
          )}

          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-white mb-4">
              Organization Details
            </legend>
            <div className="space-y-4">
              <div>
                <label htmlFor="organizationName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Organization name
                </label>
                <input
                  id="organizationName"
                  name="organizationName"
                  type="text"
                  autoComplete="organization"
                  required
                  value={formData.organizationName}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`mt-1 appearance-none relative block w-full px-3 py-2 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                    fieldErrors.organizationName
                      ? 'border-red-500 dark:border-red-500'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}
                  disabled={loading}
                  aria-invalid={!!fieldErrors.organizationName}
                  aria-describedby={fieldErrors.organizationName ? 'org-name-error' : undefined}
                />
                {fieldErrors.organizationName && (
                  <p id="org-name-error" className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                    {fieldErrors.organizationName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="organizationSlug" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Organization slug
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <span className="text-sm font-mono">helpdesk.</span>
                  </span>
                  <input
                    id="organizationSlug"
                    name="organizationSlug"
                    type="text"
                    required
                    value={formData.organizationSlug}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`appearance-none relative block w-full px-3 py-2 pl-24 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                      fieldErrors.organizationSlug
                        ? 'border-red-500 dark:border-red-500'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                    disabled={loading}
                    aria-invalid={!!fieldErrors.organizationSlug}
                    aria-describedby={fieldErrors.organizationSlug ? 'org-slug-error' : 'org-slug-hint'}
                  />
                </div>
                {fieldErrors.organizationSlug ? (
                  <p id="org-slug-error" className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                    {fieldErrors.organizationSlug}
                  </p>
                ) : (
                  <p id="org-slug-hint" className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Your organization URL: helpdesk.{formData.organizationSlug || 'your-org'}.com
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-white mb-4">
              Admin Account
            </legend>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="adminFirstName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    First name
                  </label>
                  <input
                    id="adminFirstName"
                    name="adminFirstName"
                    type="text"
                    autoComplete="given-name"
                    required
                    value={formData.adminFirstName}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`mt-1 appearance-none relative block w-full px-3 py-2 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                      fieldErrors.adminFirstName
                        ? 'border-red-500 dark:border-red-500'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                    disabled={loading}
                    aria-invalid={!!fieldErrors.adminFirstName}
                  />
                  {fieldErrors.adminFirstName && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                      {fieldErrors.adminFirstName}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="adminLastName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Last name
                  </label>
                  <input
                    id="adminLastName"
                    name="adminLastName"
                    type="text"
                    autoComplete="family-name"
                    required
                    value={formData.adminLastName}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`mt-1 appearance-none relative block w-full px-3 py-2 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                      fieldErrors.adminLastName
                        ? 'border-red-500 dark:border-red-500'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                    disabled={loading}
                    aria-invalid={!!fieldErrors.adminLastName}
                  />
                  {fieldErrors.adminLastName && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                      {fieldErrors.adminLastName}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="adminEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Email address
                </label>
                <input
                  id="adminEmail"
                  name="adminEmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.adminEmail}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`mt-1 appearance-none relative block w-full px-3 py-2 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                    fieldErrors.adminEmail
                      ? 'border-red-500 dark:border-red-500'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}
                  disabled={loading}
                  aria-invalid={!!fieldErrors.adminEmail}
                  aria-describedby={fieldErrors.adminEmail ? 'admin-email-error' : undefined}
                />
                {fieldErrors.adminEmail && (
                  <p id="admin-email-error" className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                    {fieldErrors.adminEmail}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="adminPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="adminPassword"
                    name="adminPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={formData.adminPassword}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`appearance-none relative block w-full px-3 py-2 pr-10 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                      fieldErrors.adminPassword
                        ? 'border-red-500 dark:border-red-500'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                    disabled={loading}
                    aria-invalid={!!fieldErrors.adminPassword}
                    aria-describedby={fieldErrors.adminPassword ? 'admin-pass-error' : 'admin-pass-hint'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88a3 3 0 114.242-4.242M9.88 9.88L6 6m0 0l-4 4m4-4h16v16" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                {fieldErrors.adminPassword ? (
                  <p id="admin-pass-error" className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                    {fieldErrors.adminPassword}
                  </p>
                ) : (
                  <p id="admin-pass-hint" className="mt-1 text-sm text-gray-500 dark:text-gray-400 space-y-1">
                    {passwordRequirements.map((req, i) => (
                      <span key={i} className="flex items-center gap-1.5">
                        <span className={`w-4 h-4 rounded border ${req.met ? 'border-green-500 bg-green-500' : 'border-gray-300 dark:border-gray-600'} flex items-center justify-center`}>
                          {req.met && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                        </span>
                        <span className={req.met ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}>{req.text}</span>
                      </span>
                    ))}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="adminConfirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Confirm password
                </label>
                <input
                  id="adminConfirmPassword"
                  name="adminConfirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={formData.adminConfirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`mt-1 appearance-none relative block w-full px-3 py-2 border placeholder-gray-400 dark:placeholder-gray-500 text-gray-900 dark:text-white bg-white dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${
                    fieldErrors.adminConfirmPassword
                      ? 'border-red-500 dark:border-red-500'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}
                  disabled={loading}
                  aria-invalid={!!fieldErrors.adminConfirmPassword}
                />
                {fieldErrors.adminConfirmPassword && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                    {fieldErrors.adminConfirmPassword}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={loading || authLoading}
            className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              'Create organization & account'
            )}
          </button>
        </form>

        <p className="text-center text-sm text-gray-600 dark:text-gray-400">
          By creating an organization, you agree to our{' '}
          <Link to="/terms" className="font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500">
            Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  );
}