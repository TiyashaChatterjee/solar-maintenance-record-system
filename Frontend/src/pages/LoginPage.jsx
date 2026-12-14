import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Sun, Lock, Mail, ShieldPlus, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { authApi } from '../api/services';
import Modal from '../components/common/Modal';
import PasswordInput from '../components/common/PasswordInput';
import { extractErrorMessage } from '../utils/formatters';

export default function LoginPage() {
  const { user, login } = useAuth();
  const { showToast } = useToast();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [bootstrapOpen, setBootstrapOpen] = useState(false);
  const [bootForm, setBootForm] = useState({
    name: '',
    email: '',
    password: '',
    bootstrapSecret: '',
  });
  const [bootSubmitting, setBootSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login({ email, password });
      showToast(`Welcome, ${loggedInUser.name}`);
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e) => {
    e.preventDefault();
    setBootSubmitting(true);
    try {
      await authApi.bootstrapAdmin(bootForm);
      showToast('Initial Admin account bootstrapped! You can now sign in.');
      setEmail(bootForm.email);
      setPassword(bootForm.password);
      setBootstrapOpen(false);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBootSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-lg border border-slate-200 border-t-4 border-t-amber-500 shadow-sm overflow-hidden">
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-slate-900 text-amber-400 flex items-center justify-center">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">SolarOps</h1>
              <p className="text-xs text-slate-500">
                Solar Panel Maintenance Record System
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to night theme'}
            className="p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@solarops.edu"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <PasswordInput
              id="password"
              leftIcon={Lock}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-slate-900 text-white py-2.5 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Quick Demo Credentials
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin@solarops.edu', 'Admin@123')}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-xs font-medium text-slate-700"
                >
                  Fill Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('rohan.tech@solarops.edu', 'Tech@123')}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-xs font-medium text-slate-700"
                >
                  Fill Technician
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBootstrapOpen(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-amber-700"
            >
              <ShieldPlus className="w-3.5 h-3.5" />
              First-time Setup? Bootstrap Initial Admin
            </button>
          </div>
        </form>
      </div>

      <Modal
        isOpen={bootstrapOpen}
        onClose={() => setBootstrapOpen(false)}
        title="One-Time Admin Bootstrap"
      >
        <form onSubmit={handleBootstrap} className="space-y-4">
          <p className="text-xs text-slate-500">
            Creates the very first Admin account using the server <code>BOOTSTRAP_SECRET</code>.
            Disabled permanently once an Admin exists.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Admin Name *</label>
            <input
              required
              value={bootForm.name}
              onChange={(e) => setBootForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Admin Email *</label>
            <input
              type="email"
              required
              value={bootForm.email}
              onChange={(e) => setBootForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password *</label>
            <PasswordInput
              required
              minLength={6}
              value={bootForm.password}
              onChange={(e) => setBootForm((f) => ({ ...f, password: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Bootstrap Secret *
            </label>
            <PasswordInput
              required
              value={bootForm.bootstrapSecret}
              onChange={(e) => setBootForm((f) => ({ ...f, bootstrapSecret: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setBootstrapOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={bootSubmitting}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
            >
              {bootSubmitting ? 'Creating...' : 'Bootstrap Admin'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
