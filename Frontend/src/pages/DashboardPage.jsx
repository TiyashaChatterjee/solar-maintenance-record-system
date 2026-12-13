import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Wrench,
  ArrowRight,
  Zap,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dashboardApi } from '../api/services';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { formatDate, formatLabel } from '../utils/formatters';

function AdminDashboardView({ data }) {
  const { kpis, panelStatusBreakdown, monthlyTrend, urgentTasks, recentRecords } = data;
  const totalPanels = Math.max(1, kpis.totalPanels);
  const maxTrend = Math.max(1, ...monthlyTrend.map((m) => m.count));

  const statusRows = [
    { key: 'active', label: 'Active', color: 'bg-emerald-500' },
    { key: 'needs_maintenance', label: 'Needs Maintenance', color: 'bg-amber-500' },
    { key: 'under_maintenance', label: 'Under Maintenance', color: 'bg-sky-500' },
    { key: 'faulty', label: 'Faulty', color: 'bg-red-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Panels"
          value={kpis.totalPanels}
          subtitle={`${kpis.totalCapacityKw} kW across ${kpis.totalSites} sites`}
          icon={Cpu}
          tone="amber"
        />
        <StatCard
          title="Overdue Tasks"
          value={kpis.overdueTasksCount}
          subtitle={`${kpis.dueSchedulesCount} due schedule(s) ready`}
          icon={AlertTriangle}
          tone="red"
        />
        <StatCard
          title="Pending Verification"
          value={kpis.pendingVerificationCount}
          subtitle="Records awaiting Admin review"
          icon={ShieldAlert}
          tone="sky"
        />
        <StatCard
          title="Verified This Month"
          value={kpis.completedThisMonthCount}
          subtitle={`${kpis.dueThisWeekCount} task(s) due this week`}
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      {(kpis.pendingVerificationCount > 0 || kpis.dueSchedulesCount > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div className="text-amber-900">
            <strong>Action Needed:</strong> {kpis.pendingVerificationCount} record(s) awaiting
            verification and {kpis.dueSchedulesCount} recurring schedule(s) due for task generation.
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {kpis.pendingVerificationCount > 0 && (
              <Link
                to="/records?verificationStatus=pending_verification"
                className="font-semibold text-amber-800 underline"
              >
                Review Records
              </Link>
            )}
            {kpis.dueSchedulesCount > 0 && (
              <Link to="/schedules" className="font-semibold text-amber-800 underline">
                Open Schedules
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Panel Health Distribution</h3>
          <div className="space-y-3">
            {statusRows.map((row) => {
              const count = panelStatusBreakdown[row.key] || 0;
              const pct = Math.round((count / totalPanels) * 100);
              return (
                <div key={row.key}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{row.label}</span>
                    <span>
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div className={`${row.color} h-2.5 rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Monthly Maintenance Activity
          </h3>
          {monthlyTrend.length === 0 ? (
            <p className="text-sm text-slate-500">No historical records yet.</p>
          ) : (
            <div className="flex items-end gap-4 h-40 pt-4">
              {monthlyTrend.map((m) => {
                const heightPct = Math.max(12, Math.round((m.count / maxTrend) * 100));
                return (
                  <div key={m.label} className="flex-1 flex flex-col items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">{m.count}</span>
                    <div className="w-full max-w-[42px] bg-amber-100 rounded-t-md h-28 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-amber-500 rounded-t-md transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500">{m.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Open & Urgent Work Orders</h3>
            <Link
              to="/tasks"
              className="text-xs font-semibold text-amber-700 hover:text-amber-600 inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {urgentTasks.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">All scheduled tasks are complete.</p>
            ) : (
              urgentTasks.map((t) => (
                <div key={t._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {t.taskCode} · {t.panelId?.panelCode || t.siteId?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Assigned to {t.assignedTo?.name} · Due {formatDate(t.dueDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={t.targetScope} />
                    {t.isOverdue && <StatusBadge value="overdue" />}
                    <StatusBadge value={t.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Service Records</h3>
            <Link
              to="/records"
              className="text-xs font-semibold text-amber-700 hover:text-amber-600 inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {recentRecords.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No service records logged yet.</p>
            ) : (
              recentRecords.map((r) => (
                <div key={r._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {r.panelId?.panelCode || r.siteId?.name} — {formatLabel(r.maintenanceType)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Performed by {r.performedBy?.name} on {formatDate(r.performedAt)}
                    </p>
                  </div>
                  <StatusBadge value={r.verificationStatus} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TechnicianDashboardView({ data }) {
  const { kpis, assignedQueue, recentRecords } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Pending & Active"
          value={kpis.pendingCount + kpis.inProgressCount}
          subtitle={`${kpis.needsFollowUpCount} needs follow-up`}
          icon={Wrench}
          tone="amber"
        />
        <StatCard
          title="Overdue"
          value={kpis.overdueCount}
          subtitle="Requires immediate attention"
          icon={AlertTriangle}
          tone="red"
        />
        <StatCard
          title="Awaiting Verification"
          value={kpis.awaitingVerificationCount}
          subtitle={`${kpis.dueTodayCount} due today`}
          icon={Clock}
          tone="sky"
        />
        <StatCard
          title="Logged This Month"
          value={kpis.completedThisMonthCount}
          subtitle="Submissions by you"
          icon={Zap}
          tone="emerald"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">My Assigned Maintenance Queue</h3>
          <Link
            to="/tasks"
            className="text-xs font-semibold text-amber-700 hover:text-amber-600 inline-flex items-center gap-1"
          >
            Open Task Board <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-slate-200">
          {assignedQueue.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No active tasks assigned to you right now.</p>
          ) : (
            assignedQueue.map((task) => {
              const canLog = ['pending', 'in_progress', 'needs_follow_up'].includes(task.status);
              return (
                <div
                  key={task._id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900">
                        {task.taskCode} · {task.panelId?.panelCode || task.siteId?.name}
                      </span>
                      <StatusBadge value={task.targetScope} />
                      <StatusBadge value={task.priority} />
                      <StatusBadge value={task.status} />
                      {task.isOverdue && <StatusBadge value="overdue" />}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {task.siteId?.name}
                      {task.panelId?.zoneLabel ? ` (${task.panelId.zoneLabel})` : ''} · Due{' '}
                      {formatDate(task.dueDate)}
                    </p>
                    {task.instructions && (
                      <p className="text-xs text-slate-600 mt-1">{task.instructions}</p>
                    )}
                  </div>
                  {canLog ? (
                    <Link
                      to={`/tasks/${task._id}/log`}
                      className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 shrink-0"
                    >
                      Log Maintenance
                    </Link>
                  ) : (
                    <span className="text-xs text-slate-500 italic shrink-0">
                      {formatLabel(task.status)}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Your Recent Submissions</h3>
        </div>
        <div className="divide-y divide-slate-200">
          {recentRecords.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No logs submitted yet.</p>
          ) : (
            recentRecords.map((rec) => (
              <div key={rec._id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {rec.panelId?.panelCode || rec.siteId?.name} — {formatLabel(rec.maintenanceType)}
                  </p>
                  <p className="text-xs text-slate-500">Logged on {formatDate(rec.performedAt)}</p>
                </div>
                <StatusBadge value={rec.verificationStatus} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res =
          user.role === 'admin'
            ? await dashboardApi.admin()
            : await dashboardApi.technician();
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user.role]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {user.role === 'admin' ? 'Operations Overview' : 'Technician Workspace'}
        </h2>
        <p className="text-sm text-slate-500">
          {user.role === 'admin'
            ? 'Solar array health, pending record verifications, and recurring schedules.'
            : 'Track assigned inspections, record electrical readings, and follow up on reviews.'}
        </p>
      </div>

      {loading || !data ? (
        <div className="p-12 text-center text-sm text-slate-500">Loading dashboard metrics...</div>
      ) : user.role === 'admin' ? (
        <AdminDashboardView data={data} />
      ) : (
        <TechnicianDashboardView data={data} />
      )}
    </div>
  );
}
