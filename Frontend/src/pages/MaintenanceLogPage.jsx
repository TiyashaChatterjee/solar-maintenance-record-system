import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import { panelApi, recordApi, siteApi, taskApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import { extractErrorMessage, formatLabel } from '../utils/formatters';

export default function MaintenanceLogPage() {
  const { id: taskId } = useParams();
  const [searchParams] = useSearchParams();
  const queryPanelId = searchParams.get('panelId') || '';
  const querySiteId = searchParams.get('siteId') || '';

  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [task, setTask] = useState(null);
  const [sites, setSites] = useState([]);
  const [panels, setPanels] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    targetScope: queryPanelId ? 'panel' : 'site',
    siteId: querySiteId,
    panelId: queryPanelId,
    performedBy: '',
    maintenanceType: 'preventive',
    checklist: {
      surfaceCleaned: true,
      wiringInspected: true,
      mountingSecure: true,
      inverterChecked: false,
      shadingClear: true,
    },
    readings: {
      voltageBefore: '',
      voltageAfter: '',
      currentBefore: '',
      currentAfter: '',
      powerBefore: '',
      powerAfter: '',
    },
    conditionFound: 'good',
    followUpRequired: false,
    resultingPanelStatus: 'active',
    partsReplaced: [],
    durationMinutes: 30,
    notes: '',
    attachmentUrlsText: '',
  });

  useEffect(() => {
    let mounted = true;
    async function init() {
      setLoading(true);
      try {
        if (taskId) {
          const taskData = await taskApi.get(taskId);
          if (!mounted) return;
          setTask(taskData);
          setForm((prev) => ({
            ...prev,
            targetScope: taskData.targetScope,
            siteId: taskData.siteId?._id || taskData.siteId || '',
            panelId: taskData.panelId?._id || '',
            maintenanceType: taskData.taskType || 'preventive',
          }));
        } else {
          const [sitesData, panelsRes] = await Promise.all([
            siteApi.list(),
            panelApi.list({ limit: 100 }),
          ]);
          if (!mounted) return;

          const assignedIds = (user?.assignedSiteIds || []).map((s) =>
            typeof s === 'string' ? s : s._id
          );
          const allowedSites = isAdmin
            ? sitesData
            : sitesData.filter((s) => assignedIds.includes(s._id));

          setSites(allowedSites);
          setPanels(panelsRes.data);

          const defaultSite = querySiteId || allowedSites[0]?._id || '';
          const defaultPanel =
            queryPanelId ||
            panelsRes.data.find((p) => (p.siteId?._id || p.siteId) === defaultSite)?._id ||
            '';

          setForm((prev) => ({
            ...prev,
            siteId: defaultSite,
            panelId: prev.targetScope === 'panel' ? defaultPanel : '',
          }));

          if (isAdmin) {
            userApi.list({ role: 'technician', isActive: true }).then(setTechnicians).catch(() => {});
          }
        }
      } catch (err) {
        showToast(extractErrorMessage(err), 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [taskId, queryPanelId, querySiteId, isAdmin, user?.assignedSiteIds, showToast]);

  const sitePanels = panels.filter(
    (p) => (p.siteId?._id || p.siteId) === form.siteId && p.status !== 'decommissioned'
  );

  const toggleChecklist = (key) => {
    setForm((prev) => ({
      ...prev,
      checklist: { ...prev.checklist, [key]: !prev.checklist[key] },
    }));
  };

  const handleReadingChange = (key, val) => {
    setForm((prev) => ({
      ...prev,
      readings: { ...prev.readings, [key]: val },
    }));
  };

  const addPartRow = () => {
    setForm((prev) => ({
      ...prev,
      partsReplaced: [...prev.partsReplaced, { partName: '', quantity: 1, cost: 0 }],
    }));
  };

  const updatePartRow = (index, field, value) => {
    setForm((prev) => {
      const next = [...prev.partsReplaced];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, partsReplaced: next };
    });
  };

  const removePartRow = (index) => {
    setForm((prev) => ({
      ...prev,
      partsReplaced: prev.partsReplaced.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const toNumOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
      const attachmentUrls = form.attachmentUrlsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        taskId: taskId || null,
        targetScope: form.targetScope,
        siteId: form.siteId,
        panelId: form.targetScope === 'site' ? null : form.panelId,
        ...(isAdmin && form.performedBy ? { performedBy: form.performedBy } : {}),
        maintenanceType: form.maintenanceType,
        checklist: form.checklist,
        readings: {
          voltageBefore: toNumOrNull(form.readings.voltageBefore),
          voltageAfter: toNumOrNull(form.readings.voltageAfter),
          currentBefore: toNumOrNull(form.readings.currentBefore),
          currentAfter: toNumOrNull(form.readings.currentAfter),
          powerBefore: toNumOrNull(form.readings.powerBefore),
          powerAfter: toNumOrNull(form.readings.powerAfter),
        },
        conditionFound: form.conditionFound,
        followUpRequired: form.followUpRequired,
        resultingPanelStatus: form.targetScope === 'panel' ? form.resultingPanelStatus : null,
        partsReplaced: form.partsReplaced
          .filter((p) => p.partName.trim())
          .map((p) => ({
            partName: p.partName.trim(),
            quantity: Number(p.quantity),
            cost: Number(p.cost),
          })),
        durationMinutes: Number(form.durationMinutes),
        notes: form.notes,
        attachmentUrls,
      };

      await recordApi.create(payload);
      showToast(
        isAdmin
          ? 'Pre-verified maintenance record saved.'
          : 'Maintenance record submitted for Admin verification.'
      );
      navigate('/records');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading inspection form...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold text-slate-900">
              {task ? `Log Service — ${task.taskCode}` : 'Log Ad-hoc Inspection Record'}
            </h2>
            <StatusBadge value={form.targetScope} />
          </div>
          <p className="text-sm text-slate-500">
            {task
              ? `${task.siteId?.name}${task.panelId ? ` · ${task.panelId.panelCode}` : ' (Site-Wide)'} · ${formatLabel(task.taskType)}`
              : isAdmin
                ? 'Log a pre-verified ad-hoc inspection for any active site or panel.'
                : 'Log an ad-hoc inspection for your assigned solar sites (requires Admin verification).'}
          </p>
        </div>
      </div>

      {!task && !isAdmin && sites.length === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
          You have no assigned solar sites yet. Ask an Admin to assign sites to your profile before
          logging ad-hoc inspections.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        {!task && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Scope</label>
              <select
                value={form.targetScope}
                onChange={(e) => {
                  const scope = e.target.value;
                  setForm((f) => ({
                    ...f,
                    targetScope: scope,
                    panelId: scope === 'panel' ? sitePanels[0]?._id || '' : '',
                  }));
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="site">Site-Wide Inspection</option>
                <option value="panel">Specific Solar Panel</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Solar Site *</label>
              <select
                value={form.siteId}
                onChange={(e) => {
                  const newSiteId = e.target.value;
                  const firstPanel = panels.find(
                    (p) => (p.siteId?._id || p.siteId) === newSiteId && p.status !== 'decommissioned'
                  );
                  setForm((f) => ({
                    ...f,
                    siteId: newSiteId,
                    panelId: f.targetScope === 'panel' ? firstPanel?._id || '' : '',
                  }));
                }}
                required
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
                  Solar Panel *
                </label>
                <select
                  value={form.panelId}
                  onChange={(e) => setForm((f) => ({ ...f, panelId: e.target.value }))}
                  required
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Maintenance Type
              </label>
              <select
                value={form.maintenanceType}
                onChange={(e) => setForm((f) => ({ ...f, maintenanceType: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="preventive">Preventive</option>
                <option value="cleaning">Cleaning</option>
                <option value="inspection">Inspection</option>
                <option value="corrective">Corrective</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>
          </div>
        )}

        {isAdmin && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Performed By (Optional — defaults to you)
            </label>
            <select
              value={form.performedBy}
              onChange={(e) => setForm((f) => ({ ...f, performedBy: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Myself ({user?.name})</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Safety & Field Checklist</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              ['surfaceCleaned', 'Panel / array surface cleaned'],
              ['wiringInspected', 'MC4 connectors & wiring inspected'],
              ['mountingSecure', 'Mounting frame & torque bolts secure'],
              ['inverterChecked', 'Inverter / MPPT reading verified'],
              ['shadingClear', 'No shading or debris obstruction'],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-sm"
              >
                <input
                  type="checkbox"
                  checked={form.checklist[key]}
                  onChange={() => toggleChecklist(key)}
                  className="rounded text-amber-500 focus:ring-amber-500"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Electrical Readings (Before & After)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ['voltageBefore', 'Voltage Before (V)'],
              ['currentBefore', 'Current Before (A)'],
              ['powerBefore', 'Power Before (W)'],
              ['voltageAfter', 'Voltage After (V)'],
              ['currentAfter', 'Current After (A)'],
              ['powerAfter', 'Power After (W)'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs text-slate-600 mb-1">{label}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.readings[key]}
                  onChange={(e) => handleReadingChange(key, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Condition Found *
            </label>
            <select
              value={form.conditionFound}
              onChange={(e) => setForm((f) => ({ ...f, conditionFound: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="good">Good</option>
              <option value="minor_wear">Minor Wear</option>
              <option value="degraded">Degraded</option>
              <option value="damaged">Damaged</option>
            </select>
          </div>
          {form.targetScope === 'panel' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Resulting Panel Status *
              </label>
              <select
                value={form.resultingPanelStatus}
                onChange={(e) => setForm((f) => ({ ...f, resultingPanelStatus: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="active">Active (Operational)</option>
                <option value="needs_maintenance">Needs Follow-up</option>
                <option value="faulty">Faulty</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Labor Duration (minutes) *
            </label>
            <input
              type="number"
              min="1"
              required
              value={form.durationMinutes}
              onChange={(e) => setForm((f) => ({ ...f, durationMinutes: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.followUpRequired}
            onChange={(e) => setForm((f) => ({ ...f, followUpRequired: e.target.checked }))}
            className="rounded text-amber-500 focus:ring-amber-500"
          />
          <span>Follow-up work required (e.g., damaged panel or follow-up repair needed)</span>
        </label>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-900">Parts Replaced (Optional)</h3>
            <button
              type="button"
              onClick={addPartRow}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-600"
            >
              <Plus className="w-3.5 h-3.5" /> Add Part
            </button>
          </div>
          <div className="space-y-2">
            {form.partsReplaced.map((part, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  placeholder="Part name (e.g. MC4 Connector)"
                  value={part.partName}
                  onChange={(e) => updatePartRow(idx, 'partName', e.target.value)}
                  className="col-span-6 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={part.quantity}
                  onChange={(e) => updatePartRow(idx, 'quantity', e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Cost (₹)"
                  value={part.cost}
                  onChange={(e) => updatePartRow(idx, 'cost', e.target.value)}
                  className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removePartRow(idx)}
                  className="col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Technician Observations & Work Summary *
          </label>
          <textarea
            required
            rows={4}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Describe cleaning, measurements, anomalies, or follow-up recommendations..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Inspection Photo URLs (Optional, comma or newline separated)
          </label>
          <textarea
            rows={2}
            value={form.attachmentUrlsText}
            onChange={(e) => setForm((f) => ({ ...f, attachmentUrlsText: e.target.value }))}
            placeholder="https://example.com/inspection-photo.jpg"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (!task && !isAdmin && sites.length === 0)}
            className="px-5 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Maintenance Record'}
          </button>
        </div>
      </form>
    </div>
  );
}
