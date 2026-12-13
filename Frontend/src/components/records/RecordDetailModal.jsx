import React, { useEffect, useState } from 'react';
import { Check, X as XIcon, ShieldCheck, ShieldX, ClipboardPlus } from 'lucide-react';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { panelApi, recordApi, taskApi, userApi } from '../../api/services';
import { extractErrorMessage, formatDateTime, formatLabel, toInputDate } from '../../utils/formatters';

const CHECKLIST_LABELS = [
  { key: 'surfaceCleaned', label: 'Surface Cleaned' },
  { key: 'wiringInspected', label: 'Wiring & MC4 Inspected' },
  { key: 'mountingSecure', label: 'Mounting & Bolts Secure' },
  { key: 'inverterChecked', label: 'Inverter / MPPT Checked' },
  { key: 'shadingClear', label: 'No Shading Obstruction' },
];

export default function RecordDetailModal({ record, onClose, onUpdated }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [verificationNotes, setVerificationNotes] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [spawnOpen, setSpawnOpen] = useState(false);
  const [sitePanels, setSitePanels] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [selectedPanelIds, setSelectedPanelIds] = useState([]);
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState(toInputDate(new Date(Date.now() + 3 * 86400000)));
  const [instructions, setInstructions] = useState('');
  const [spawning, setSpawning] = useState(false);

  useEffect(() => {
    setVerificationNotes('');
    setSpawnOpen(false);
    setSelectedPanelIds([]);
  }, [record]);

  useEffect(() => {
    if (isAdmin && spawnOpen && record?.siteId) {
      const siteId = record.siteId?._id || record.siteId;
      panelApi
        .list({ siteId, limit: 100 })
        .then((r) => setSitePanels(r.data.filter((p) => p.status !== 'decommissioned')))
        .catch(() => {});
      userApi
        .list({ role: 'technician', isActive: true })
        .then((techs) => {
          setTechnicians(techs);
          if (techs[0]) setAssignedTo(techs[0].id);
        })
        .catch(() => {});
    }
  }, [isAdmin, spawnOpen, record]);

  if (!record) return null;

  const handleVerify = async (decision) => {
    if (decision === 'rejected' && !verificationNotes.trim()) {
      showToast('Please provide verification notes explaining the rejection.', 'error');
      return;
    }
    setVerifying(true);
    try {
      await recordApi.verify(record._id, {
        decision,
        verificationNotes: verificationNotes.trim(),
      });
      showToast(
        decision === 'verified'
          ? 'Maintenance record approved and verified.'
          : 'Record rejected; task moved to Needs Follow-up.'
      );
      if (onUpdated) onUpdated();
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setVerifying(false);
    }
  };

  const togglePanelSelection = (id) => {
    setSelectedPanelIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSpawnFollowUps = async (e) => {
    e.preventDefault();
    if (selectedPanelIds.length === 0) {
      showToast('Select at least one panel.', 'error');
      return;
    }
    setSpawning(true);
    try {
      const created = await taskApi.createFromRecord({
        sourceRecordId: record._id,
        panelIds: selectedPanelIds,
        assignedTo,
        taskType: 'corrective',
        priority: 'high',
        scheduledDate: toInputDate(new Date()),
        dueDate,
        instructions,
      });
      showToast(`Created ${created.length} panel follow-up task(s).`);
      setSpawnOpen(false);
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSpawning(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(record)}
      onClose={onClose}
      title={`Service Record — ${record.panelId?.panelCode || record.siteId?.name || 'Inspection'}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5 text-sm">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
          <div>
            <p className="text-xs text-slate-500">Performed At</p>
            <p className="font-medium text-slate-900">{formatDateTime(record.performedAt)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Performed By</p>
            <p className="font-medium text-slate-900">{record.performedBy?.name || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Submitted By</p>
            <p className="font-medium text-slate-900">{record.submittedBy?.name || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Target Scope</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <StatusBadge value={record.targetScope} />
              <span className="text-xs text-slate-600">{record.siteId?.name}</span>
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-500">Condition Found</p>
            <div className="mt-0.5">
              <StatusBadge value={record.conditionFound} />
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-500">Verification Status</p>
            <div className="mt-0.5">
              <StatusBadge value={record.verificationStatus} />
            </div>
          </div>
          {record.resultingPanelStatus && (
            <div>
              <p className="text-xs text-slate-500">Resulting Panel Status</p>
              <div className="mt-0.5">
                <StatusBadge value={record.resultingPanelStatus} />
              </div>
            </div>
          )}
          <div>
            <p className="text-xs text-slate-500">Duration</p>
            <p className="font-medium text-slate-900">{record.durationMinutes} min</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Type</p>
            <p className="font-medium text-slate-900">{formatLabel(record.maintenanceType)}</p>
          </div>
        </div>

        <div>
          <h4 className="font-semibold text-slate-900 mb-2">Inspection Checklist</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CHECKLIST_LABELS.map((item) => {
              const checked = Boolean(record.checklist?.[item.key]);
              return (
                <div
                  key={item.key}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
                    checked
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  {checked ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <XIcon className="w-4 h-4 text-slate-400" />
                  )}
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h4 className="font-semibold text-slate-900 mb-2">Electrical Readings</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">Voltage Before</p>
              <p className="font-semibold">{record.readings?.voltageBefore ?? '—'} V</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">Current Before</p>
              <p className="font-semibold">{record.readings?.currentBefore ?? '—'} A</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">Power Before</p>
              <p className="font-semibold">{record.readings?.powerBefore ?? '—'} W</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">Voltage After</p>
              <p className="font-semibold">{record.readings?.voltageAfter ?? '—'} V</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">Current After</p>
              <p className="font-semibold">{record.readings?.currentAfter ?? '—'} A</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">Power After</p>
              <p className="font-semibold">{record.readings?.powerAfter ?? '—'} W</p>
            </div>
          </div>
        </div>

        {record.partsReplaced?.length > 0 && (
          <div>
            <h4 className="font-semibold text-slate-900 mb-2">Parts Replaced</h4>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              {record.partsReplaced.map((part, idx) => (
                <div key={idx} className="flex justify-between px-3 py-2">
                  <span>
                    {part.partName} × {part.quantity}
                  </span>
                  <span className="font-medium">₹{part.cost}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h4 className="font-semibold text-slate-900 mb-1">Observations & Notes</h4>
          <p className="text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200 whitespace-pre-wrap">
            {record.notes}
          </p>
        </div>

        {record.verifiedBy && (
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
            <p className="font-semibold text-slate-800">
              Reviewed by {record.verifiedBy?.name} on {formatDateTime(record.verifiedAt)}
            </p>
            {record.verificationNotes && (
              <p className="text-slate-600 mt-1">{record.verificationNotes}</p>
            )}
          </div>
        )}

        {isAdmin && record.verificationStatus === 'pending_verification' && (
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <h4 className="font-semibold text-slate-900">Admin Verification</h4>
            <textarea
              rows={2}
              value={verificationNotes}
              onChange={(e) => setVerificationNotes(e.target.value)}
              placeholder="Verification notes (required if rejecting)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerify('rejected')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100"
              >
                <ShieldX className="w-4 h-4" /> Reject (Needs Follow-up)
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerify('verified')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
              >
                <ShieldCheck className="w-4 h-4" /> Approve & Verify
              </button>
            </div>
          </div>
        )}

        {isAdmin && record.targetScope === 'site' && (
          <div className="border-t border-slate-200 pt-4">
            {!spawnOpen ? (
              <button
                type="button"
                onClick={() => setSpawnOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100"
              >
                <ClipboardPlus className="w-4 h-4" /> Spawn Panel Follow-up Tasks
              </button>
            ) : (
              <form onSubmit={handleSpawnFollowUps} className="space-y-3 bg-amber-50/60 p-4 rounded-lg border border-amber-200">
                <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">
                  Create Panel Follow-up Tasks
                </h4>
                <div className="max-h-32 overflow-y-auto grid grid-cols-2 gap-1.5">
                  {sitePanels.map((p) => (
                    <label key={p._id} className="flex items-center gap-2 text-xs bg-white px-2.5 py-1.5 rounded border border-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPanelIds.includes(p._id)}
                        onChange={() => togglePanelSelection(p._id)}
                      />
                      <span>{p.panelCode}</span>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    required
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  >
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  />
                </div>
                <input
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Follow-up instructions..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSpawnOpen(false)}
                    className="px-3 py-1.5 rounded border border-slate-300 text-xs bg-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={spawning}
                    className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-semibold"
                  >
                    {spawning ? 'Creating...' : 'Create Follow-ups'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
