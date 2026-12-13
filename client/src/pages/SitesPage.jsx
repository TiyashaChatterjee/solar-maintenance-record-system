import React, { useCallback, useEffect, useState } from 'react';
import { Plus, MapPin, Edit, Archive } from 'lucide-react';
import { siteApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import Modal from '../components/common/Modal';
import EmptyState from '../components/common/EmptyState';
import { extractErrorMessage } from '../utils/formatters';

export default function SitesPage() {
  const { showToast } = useToast();
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', location: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadSites = useCallback(async () => {
    setLoading(true);
    try {
      const data = await siteApi.list();
      setSites(data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  const openModal = (site = null) => {
    setEditing(site);
    setForm({
      name: site?.name || '',
      location: site?.location || '',
      description: site?.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) {
        await siteApi.update(editing._id, form);
        showToast('Solar site updated.');
      } else {
        await siteApi.create(form);
        showToast('Solar site created.');
      }
      setModalOpen(false);
      loadSites();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchive = async (site) => {
    if (!window.confirm(`Archive solar site "${site.name}"?`)) return;
    try {
      await siteApi.update(site._id, { isArchived: true });
      showToast('Site archived.');
      loadSites();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Solar Installation Sites</h2>
          <p className="text-sm text-slate-500">
            Manage campus rooftops, arrays, and installation zones.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
        >
          <Plus className="w-4 h-4" />
          Add Site
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading solar sites...
        </div>
      ) : sites.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No solar sites added yet"
          description="Create your first rooftop or ground array site to begin registering panels."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sites.map((site) => (
            <div
              key={site._id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{site.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{site.location}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(site)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                      title="Edit site"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(site)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                      title="Archive site"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {site.description && (
                  <p className="text-sm text-slate-600 mt-3">{site.description}</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                <div>
                  <p className="text-xs text-slate-500">Panels</p>
                  <p className="text-sm font-bold text-slate-900">{site.panelCount}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Capacity</p>
                  <p className="text-sm font-bold text-slate-900">{site.totalCapacityKw} kW</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Faulty</p>
                  <p
                    className={`text-sm font-bold ${
                      site.faultyCount > 0 ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {site.faultyCount}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Solar Site' : 'Create Solar Site'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Site Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Location *</label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
            >
              {submitting ? 'Saving...' : 'Save Site'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
