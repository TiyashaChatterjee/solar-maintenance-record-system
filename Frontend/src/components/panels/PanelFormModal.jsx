import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { panelApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage, toInputDate } from '../../utils/formatters';

const INITIAL_FORM = {
  serialNumber: '',
  panelCode: '',
  siteId: '',
  zoneLabel: 'Zone A',
  manufacturer: '',
  model: '',
  ratedWattage: 500,
  installedAt: toInputDate(new Date()),
  warrantyUntil: '',
  status: 'active',
  notes: '',
};

export default function PanelFormModal({ isOpen, onClose, sites, editingPanel, onSaved }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingPanel) {
      setForm({
        serialNumber: editingPanel.serialNumber || '',
        panelCode: editingPanel.panelCode || '',
        siteId: editingPanel.siteId?._id || editingPanel.siteId || '',
        zoneLabel: editingPanel.zoneLabel || 'Zone A',
        manufacturer: editingPanel.manufacturer || '',
        model: editingPanel.model || '',
        ratedWattage: editingPanel.ratedWattage || 500,
        installedAt: toInputDate(editingPanel.installedAt),
        warrantyUntil: toInputDate(editingPanel.warrantyUntil),
        status: editingPanel.status || 'active',
        notes: editingPanel.notes || '',
      });
    } else {
      setForm({
        ...INITIAL_FORM,
        siteId: sites[0]?._id || '',
      });
    }
  }, [editingPanel, sites, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        ratedWattage: Number(form.ratedWattage),
        warrantyUntil: form.warrantyUntil || null,
      };
      if (editingPanel) {
        await panelApi.update(editingPanel._id, payload);
        showToast('Solar panel updated successfully.');
      } else {
        await panelApi.create(payload);
        showToast('Solar panel registered successfully.');
      }
      onSaved();
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPanel ? `Edit Panel ${editingPanel.panelCode}` : 'Register Solar Panel'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Panel Code *</label>
            <input
              name="panelCode"
              value={form.panelCode}
              onChange={handleChange}
              required
              placeholder="e.g. SP-NB-004"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Serial Number *</label>
            <input
              name="serialNumber"
              value={form.serialNumber}
              onChange={handleChange}
              required
              placeholder="e.g. SN-2026-ENG-004"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Solar Site *</label>
            <select
              name="siteId"
              value={form.siteId}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            >
              <option value="">Select Site</option>
              {sites.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Zone / Row</label>
            <input
              name="zoneLabel"
              value={form.zoneLabel}
              onChange={handleChange}
              placeholder="e.g. Row A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturer *</label>
            <input
              name="manufacturer"
              value={form.manufacturer}
              onChange={handleChange}
              required
              placeholder="e.g. Waaree Energies"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Model *</label>
            <input
              name="model"
              value={form.model}
              onChange={handleChange}
              required
              placeholder="e.g. Mono PERC 540W"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rated Wattage (W) *</label>
            <input
              type="number"
              name="ratedWattage"
              value={form.ratedWattage}
              onChange={handleChange}
              required
              min="1"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Installed Date *</label>
            <input
              type="date"
              name="installedAt"
              value={form.installedAt}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Warranty Until</label>
            <input
              type="date"
              name="warrantyUntil"
              value={form.warrantyUntil}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          {editingPanel && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="needs_maintenance">Needs Maintenance</option>
                <option value="under_maintenance">Under Maintenance</option>
                <option value="faulty">Faulty</option>
                <option value="decommissioned">Decommissioned</option>
              </select>
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={2}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : editingPanel ? 'Save Changes' : 'Register Panel'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
