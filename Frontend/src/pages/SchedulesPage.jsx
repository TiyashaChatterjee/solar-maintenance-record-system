import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Play, Plus, RefreshCw } from 'lucide-react';
import { panelApi, scheduleApi, siteApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/common/Modal';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import { extractErrorMessage, formatDate, formatLabel, toInputDate } from '../utils/formatters';

export default function SchedulesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [schedules, setSchedules] = useState([]);
  const [sites, setSites] = useState([]);
  const [panels, setPanels] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [scopeFilter, setScopeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    targetScope: 'site',
    generationMode: 'site_task',
    siteId: '',
    panelId: '',
    taskType: 'preventive',
    priority: 'medium',
    frequencyDays: 30,
    defaultAssigneeId: '',
    nextRunDate: toInputDate(new Date()),
    instructions: '',
  });

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const data = await scheduleApi.list({
        targetScope: scopeFilter || undefined,
      });
      setSchedules(data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [scopeFilter, showToast]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    siteApi.list().then((s) => {
      setSites(s);
      setForm((f) => ({ ...f, siteId: f.siteId || s[0]?._id || '' }));
    }).catch(() => {});

    if (isAdmin) {
      panelApi.list({ limit: 100 }).then((r) => setPanels(r.data)).catch(() => {});
      userApi.list({ role: 'technician', isActive: true }).then(setTechnicians).catch(() => {});
    }
  }, [isAdmin]);

  const sitePanels = panels.filter(
    (p) => (p.siteId?._id || p.siteId) === form.siteId && p.status !== 'decommissioned'
  );

  const handleScopeChange = (targetScope) => {
    setForm((f) => ({
      ...f,
      targetScope,
      generationMode: targetScope === 'site' ? 'site_task' : 'panel_task',
      panelId: targetScope === 'panel' ? sitePanels[0]?._id || '' : '',
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await scheduleApi.create({
        ...form,
        panelId: form.targetScope === 'site' ? null : form.panelId,
        defaultAssigneeId: form.defaultAssigneeId || null,
        frequencyDays: Number(form.frequencyDays),
      });
      showToast('Recurring maintenance schedule created.');
      setModalOpen(false);
      loadSchedules();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateDue = async () => {
    setGenerating(true);
    try {
      const res = await scheduleApi.generateDue();
      showToast(
        `Processed ${res.dueScheduleCount} due schedule(s): created ${res.totalCreated} task(s), skipped ${res.totalSkippedDuplicates} duplicate(s).`
      );
      loadSchedules();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRunSingle = async (schedule) => {
    try {
      const res = await scheduleApi.generateSingle(schedule._id);
      showToast(
        `${schedule.scheduleCode}: created ${res.createdCount} task(s), skipped ${res.skippedDuplicateCount} duplicate(s).`
      );
      loadSchedules();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const toggleActive = async (schedule) => {
    try {
      await scheduleApi.update(schedule._id, { isActive: !schedule.isActive });
      showToast(`Schedule ${schedule.isActive ? 'paused' : 'activated'}.`);
      loadSchedules();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Recurring Maintenance Schedules</h2>
          <p className="text-sm text-slate-500">
            Automate site-wide inspections or per-panel maintenance work orders idempotently.
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateDue}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating...' : 'Generate Due Tasks'}
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
            >
              <Plus className="w-4 h-4" />
              New Schedule
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
        <select
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Target Scopes</option>
          <option value="site">Site-Level</option>
          <option value="panel">Panel-Level</option>
        </select>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading maintenance schedules...
        </div>
      ) : schedules.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No recurring schedules configured"
          description="Create a recurring schedule to generate preventive site or panel tasks."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Scope & Mode</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Frequency</th>
                  <th className="px-4 py-3">Next Run</th>
                  <th className="px-4 py-3">State</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {schedules.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{s.title}</p>
                      <p className="text-xs text-slate-500">
                        {s.scheduleCode} · {formatLabel(s.taskType)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge value={s.targetScope} />
                        <span className="text-xs text-slate-600">{formatLabel(s.generationMode)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{s.siteId?.name}</p>
                      {s.panelId && <p className="text-xs text-slate-500">{s.panelId.panelCode}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">Every {s.frequencyDays} days</td>
                    <td className="px-4 py-3 text-slate-700">{formatDate(s.nextRunDate)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge value={s.isActive ? 'active' : 'cancelled'} label={s.isActive ? 'Active' : 'Paused'} />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {s.isActive && (
                            <button
                              type="button"
                              onClick={() => handleRunSingle(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium hover:bg-amber-100"
                            >
                              <Play className="w-3 h-3" /> Run Now
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleActive(s)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {s.isActive ? 'Pause' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isAdmin && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Create Recurring Schedule"
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Monthly Rooftop Inspection"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Target Scope</label>
                <select
                  value={form.targetScope}
                  onChange={(e) => handleScopeChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="site">Site-Level</option>
                  <option value="panel">Panel-Level</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Generation Mode
                </label>
                {form.targetScope === 'site' ? (
                  <select
                    value={form.generationMode}
                    onChange={(e) => setForm((f) => ({ ...f, generationMode: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="site_task">Single Site-Wide Task</option>
                    <option value="per_panel_tasks">One Task Per Active Panel</option>
                  </select>
                ) : (
                  <input
                    disabled
                    value="Single Panel Task"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Solar Site *</label>
                <select
                  required
                  value={form.siteId}
                  onChange={(e) => setForm((f) => ({ ...f, siteId: e.target.value, panelId: '' }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select Site</option>
                  {sites.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              {form.targetScope === 'panel' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Panel *
                  </label>
                  <select
                    required
                    value={form.panelId}
                    onChange={(e) => setForm((f) => ({ ...f, panelId: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Task Type</label>
                <select
                  value={form.taskType}
                  onChange={(e) => setForm((f) => ({ ...f, taskType: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="preventive">Preventive</option>
                  <option value="cleaning">Cleaning</option>
                  <option value="inspection">Inspection</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Interval (Days)
                </label>
                <input
                  type="number"
                  min="7"
                  max="730"
                  required
                  value={form.frequencyDays}
                  onChange={(e) => setForm((f) => ({ ...f, frequencyDays: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">First Run *</label>
                <input
                  type="date"
                  required
                  value={form.nextRunDate}
                  onChange={(e) => setForm((f) => ({ ...f, nextRunDate: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Technician (Optional)
              </label>
              <select
                value={form.defaultAssigneeId}
                onChange={(e) => setForm((f) => ({ ...f, defaultAssigneeId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Auto-assign site technician</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Instructions</label>
              <textarea
                rows={2}
                value={form.instructions}
                onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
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
                {submitting ? 'Creating...' : 'Create Schedule'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
