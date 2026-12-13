import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardPlus, Wrench } from 'lucide-react';
import { panelApi, siteApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import TaskFormModal from '../components/tasks/TaskFormModal';
import RecordDetailModal from '../components/records/RecordDetailModal';
import { extractErrorMessage, formatDate, formatLabel } from '../utils/formatters';

export default function PanelDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [panel, setPanel] = useState(null);
  const [sites, setSites] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const loadPanel = useCallback(async () => {
    setLoading(true);
    try {
      const data = await panelApi.get(id);
      setPanel(data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadPanel();
    siteApi.list().then(setSites).catch(() => {});
    if (isAdmin) {
      userApi.list({ role: 'technician', isActive: true }).then(setTechnicians).catch(() => {});
    }
  }, [loadPanel, isAdmin]);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading panel profile...</div>;
  }

  if (!panel) {
    return <div className="p-10 text-center text-sm text-slate-500">Solar panel not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/panels"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-2xl font-bold text-slate-900">{panel.panelCode}</h2>
              <StatusBadge value={panel.status} />
            </div>
            <p className="text-sm text-slate-500">
              Serial: {panel.serialNumber} · {panel.siteId?.name} ({panel.zoneLabel})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTaskModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
            >
              <ClipboardPlus className="w-4 h-4" />
              Schedule Task
            </button>
          )}
          <Link
            to={`/records/new?panelId=${panel._id}&siteId=${panel.siteId?._id || panel.siteId}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50"
          >
            <Wrench className="w-4 h-4" />
            Log Inspection
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-xs text-slate-500">Manufacturer & Model</p>
          <p className="font-semibold text-slate-900">
            {panel.manufacturer} — {panel.model}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Rated Capacity</p>
          <p className="font-semibold text-slate-900">{panel.ratedWattage} W</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Installed Date</p>
          <p className="font-semibold text-slate-900">{formatDate(panel.installedAt)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Warranty Expiry</p>
          <p className="font-semibold text-slate-900">{formatDate(panel.warrantyUntil)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Last Verified Service</p>
          <p className="font-semibold text-slate-900">{formatDate(panel.lastMaintenanceAt)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Active Schedules</p>
          <p className="font-semibold text-slate-900">{panel.schedules?.length || 0} linked</p>
        </div>
        <div className="col-span-2">
          <p className="text-xs text-slate-500">Notes</p>
          <p className="text-slate-700">{panel.notes || '—'}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Work Orders for this Panel</h3>
        </div>
        <div className="divide-y divide-slate-200">
          {panel.tasks?.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No tasks recorded for this panel.</p>
          ) : (
            panel.tasks.map((task) => (
              <div key={task._id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {task.taskCode} · {formatLabel(task.taskType)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Assigned to {task.assignedTo?.name} · Due {formatDate(task.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={task.priority} />
                  <StatusBadge value={task.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Maintenance Records ({panel.records?.length || 0})
          </h3>
        </div>
        <div className="divide-y divide-slate-200">
          {panel.records?.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No service records logged yet.</p>
          ) : (
            panel.records.map((rec) => (
              <div
                key={rec._id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatDate(rec.performedAt)} — {formatLabel(rec.maintenanceType)}
                    </span>
                    <StatusBadge value={rec.conditionFound} />
                    <StatusBadge value={rec.verificationStatus} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Performed by {rec.performedBy?.name} · Duration: {rec.durationMinutes} min ·
                    Power After: {rec.readings?.powerAfter ?? '—'} W
                  </p>
                  <p className="text-sm text-slate-700 mt-1">{rec.notes}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(rec)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  Inspect Full Log
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {isAdmin && (
        <TaskFormModal
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          sites={sites}
          panels={[panel]}
          technicians={technicians}
          defaultSiteId={panel.siteId?._id || panel.siteId}
          defaultPanelId={panel._id}
          onSaved={loadPanel}
        />
      )}

      <RecordDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onUpdated={loadPanel}
      />
    </div>
  );
}
