import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { taskApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage, toInputDate } from '../../utils/formatters';

export default function TaskFormModal({
  isOpen,
  onClose,
  sites = [],
  panels = [],
  technicians = [],
  defaultSiteId = '',
  defaultPanelId = '',
  onSaved,
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    targetScope: defaultPanelId ? 'panel' : 'site',
    siteId: defaultSiteId || '',
    panelId: defaultPanelId || '',
    assignedTo: '',
    taskType: 'preventive',
    priority: 'medium',
    scheduledDate: toInputDate(new Date()),
    dueDate: toInputDate(new Date(Date.now() + 3 * 86400000)),
    instructions: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const initialSiteId = defaultSiteId || sites[0]?._id || '';
    const matchingPanels = panels.filter(
      (p) => (p.siteId?._id || p.siteId) === initialSiteId && p.status !== 'decommissioned'
    );
    setForm((prev) => ({
      ...prev,
      targetScope: defaultPanelId ? 'panel' : prev.targetScope,
      siteId: initialSiteId,
      panelId: defaultPanelId || matchingPanels[0]?._id || '',
      assignedTo: technicians[0]?.id || technicians[0]?._id || '',
    }));
  }, [defaultSiteId, defaultPanelId, sites, panels, technicians, isOpen]);

  const sitePanels = panels.filter(
    (p) => (p.siteId?._id || p.siteId) === form.siteId && p.status !== 'decommissioned'
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'siteId') {
        const firstPanel = panels.find(
          (p) => (p.siteId?._id || p.siteId) === value && p.status !== 'decommissioned'
        );
        next.panelId = prev.targetScope === 'panel' ? firstPanel?._id || '' : '';
      }
      if (name === 'targetScope') {
        next.panelId = value === 'panel' ? sitePanels[0]?._id || '' : '';
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await taskApi.create({
        ...form,
        panelId: form.targetScope === 'site' ? null : form.panelId,
      });
      showToast('Maintenance task assigned.');
      onSaved();
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Assign Maintenance Task">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Target Scope *</label>
            <select
              name="targetScope"
              value={form.targetScope}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            >
              <option value="panel">Panel-Specific</option>
              <option value="site">Site-Wide Inspection</option>
            </select>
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
        </div>

        {form.targetScope === 'panel' && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Solar Panel *</label>
            <select
              name="panelId"
              value={form.panelId}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            >
              <option value="">Select Panel</option>
              {sitePanels.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.panelCode} — {p.serialNumber}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Assign Technician *
          </label>
          <select
            name="assignedTo"
            value={form.assignedTo}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          >
            <option value="">Select Technician</option>
            {technicians.map((t) => (
              <option key={t.id || t._id} value={t.id || t._id}>
                {t.name} ({t.specialization})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Type</label>
            <select
              name="taskType"
              value={form.taskType}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            >
              <option value="preventive">Preventive</option>
              <option value="cleaning">Cleaning</option>
              <option value="inspection">Inspection</option>
              <option value="corrective">Corrective</option>
              <option value="emergency">Emergency</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Scheduled Date</label>
            <input
              type="date"
              name="scheduledDate"
              value={form.scheduledDate}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              name="dueDate"
              value={form.dueDate}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Instructions</label>
          <textarea
            name="instructions"
            value={form.instructions}
            onChange={handleChange}
            rows={3}
            placeholder="Inspection checklist notes or safety instructions..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          />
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
            {submitting ? 'Assigning...' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
