import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, siteApi } from '../api/services';
import { extractErrorMessage } from '../utils/formatters';

export default function ProfilePage() {
  const { user, clearSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [sites, setSites] = useState([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    siteApi.list().then(setSites).catch(() => {});
  }, []);

  const assignedSiteNames = (user?.assignedSiteIds || []).map((entry) => {
    const id = typeof entry === 'string' ? entry : entry._id;
    const match = sites.find((s) => s._id === id);
    return match ? match.name : typeof entry === 'object' ? entry.name : id;
  });

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      showToast('Password updated. Please sign in again.');
      clearSession();
      navigate('/login');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Account Profile</h2>
        <p className="text-sm text-slate-500">Manage your account details and security credentials.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs text-slate-500">Full Name</p>
          <p className="font-semibold text-slate-900">{user?.name}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Email</p>
          <p className="font-semibold text-slate-900">{user?.email}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Role</p>
          <p className="font-semibold text-slate-900 capitalize">{user?.role}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Specialization</p>
          <p className="font-semibold text-slate-900">{user?.specialization || '—'}</p>
        </div>
        {user?.role === 'technician' && (
          <div className="sm:col-span-2">
            <p className="text-xs text-slate-500 mb-1">Authorized Ad-Hoc Sites</p>
            <div className="flex flex-wrap gap-1.5">
              {assignedSiteNames.length === 0 ? (
                <span className="text-slate-500">No sites assigned yet.</span>
              ) : (
                assignedSiteNames.map((name, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium"
                  >
                    {name}
                  </span>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handlePasswordChange}
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Current Password *
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">New Password *</label>
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
