import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ClipboardList, Play, Ban, CheckSquare, RotateCcw } from 'lucide-react';
import { panelApi, siteApi, taskApi, userApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { extractErrorMessage, formatDate, formatLabel } from '../utils/formatters';

export default function TasksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [sites, setSites] = useState([]);
  const [panels, setPanels] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    targetScope: '',
    overdue: false,
    page: 1,
  });

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await taskApi.list({
        status: filters.status || undefined,
        priority: filters.priority || undefined,
        targetScope: filters.targetScope || undefined,
        overdue: filters.overdue ? 'true' : undefined,
        page: filters.page,
        limit: 12,
      });
      setTasks(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    if (isAdmin) {
      siteApi.list().then(setSites).catch(() => {});
      panelApi.list({ limit: 100 }).then((r) => setPanels(r.data)).catch(() => {});
      userApi.list({ role: 'technician', isActive: true }).then(setTechnicians).catch(() => {});
    }
  }, [isAdmin]);

  const handleTransition = async (taskId, nextStatus, blockedReason = '') => {
    try {
      await taskApi.updateStatus(taskId, { status: nextStatus, blockedReason });
      showToast(`Task updated to ${formatLabel(nextStatus)}.`);
      fetchTasks();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleBlockTask = async (taskId) => {
    const reason = window.prompt('Enter blocked reason (e.g., awaiting spare part or roof access):');
    if (!reason || !reason.trim()) return;
    handleTransition(taskId, 'blocked', reason.trim());
  };

  const handleCancelTask = async (taskId) => {
    if (!window.confirm('Cancel this maintenance task?')) return;
    try {
      await taskApi.update(taskId, { status: 'cancelled' });
      showToast('Task cancelled.');
      fetchTasks();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Maintenance Tasks</h2>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Assign site-wide or panel-specific work orders and track verification.'
              : 'Execute assigned work orders and submit records for Admin verification.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
          >
            <Plus className="w-4 h-4" />
            Assign Task
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="blocked">Blocked</option>
          <option value="awaiting_verification">Awaiting Verification</option>
          <option value="needs_follow_up">Needs Follow-up</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={filters.targetScope}
          onChange={(e) => setFilters((f) => ({ ...f, targetScope: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
        >
          <option value="">All Target Scopes</option>
          <option value="panel">Panel-Specific</option>
          <option value="site">Site-Wide</option>
        </select>
        <select
          value={filters.priority}
          onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.overdue}
            onChange={(e) => setFilters((f) => ({ ...f, overdue: e.target.checked, page: 1 }))}
            className="rounded text-amber-500 focus:ring-amber-500"
          />
          Overdue Only
        </label>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading maintenance tasks...
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No maintenance tasks found"
          description="Try adjusting the status, scope, or priority filters."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Technician</th>
                  <th className="px-4 py-3">Priority / Status</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tasks.map((task) => {
                  const canStart = ['pending', 'blocked', 'needs_follow_up'].includes(task.status);
                  const canLog = ['pending', 'in_progress', 'needs_follow_up'].includes(task.status);
                  const canBlock = ['pending', 'in_progress'].includes(task.status);
                  const canCancel = ['pending', 'in_progress', 'blocked', 'needs_follow_up'].includes(
                    task.status
                  );

                  return (
                    <tr key={task._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{task.taskCode}</p>
                        <p className="text-xs text-slate-500">{formatLabel(task.taskType)}</p>
                        {task.scheduleId && (
                          <p className="text-[11px] text-amber-700">
                            {task.scheduleId.scheduleCode}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge value={task.targetScope} />
                          {task.panelId ? (
                            <Link
                              to={`/panels/${task.panelId._id}`}
                              className="font-medium text-slate-900 hover:text-amber-600"
                            >
                              {task.panelId.panelCode}
                            </Link>
                          ) : (
                            <span className="font-medium text-slate-900">Site-Wide</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {task.siteId?.name}
                          {task.panelId?.zoneLabel ? ` (${task.panelId.zoneLabel})` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-800">{task.assignedTo?.name}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge value={task.priority} />
                          <StatusBadge value={task.status} />
                          {task.isOverdue && <StatusBadge value="overdue" />}
                        </div>
                        {task.status === 'blocked' && task.blockedReason && (
                          <p className="text-xs text-red-700 mt-1">Reason: {task.blockedReason}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatDate(task.dueDate)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          {canStart && (
                            <button
                              type="button"
                              onClick={() => handleTransition(task._id, 'in_progress')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 border border-sky-200 text-xs font-medium hover:bg-sky-100"
                            >
                              <Play className="w-3 h-3" />{' '}
                              {task.status === 'pending' ? 'Start' : 'Resume'}
                            </button>
                          )}
                          {isAdmin && task.status === 'in_progress' && (
                            <button
                              type="button"
                              onClick={() => handleTransition(task._id, 'pending')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-100"
                            >
                              <RotateCcw className="w-3 h-3" /> Return to Queue
                            </button>
                          )}
                          {canLog && (
                            <Link
                              to={`/tasks/${task._id}/log`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400"
                            >
                              <CheckSquare className="w-3 h-3" /> Log Service
                            </Link>
                          )}
                          {canBlock && (
                            <button
                              type="button"
                              onClick={() => handleBlockTask(task._id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 text-red-700 border border-red-200 text-xs font-medium hover:bg-red-100"
                            >
                              <Ban className="w-3 h-3" /> Block
                            </button>
                          )}
                          {isAdmin && canCancel && (
                            <button
                              type="button"
                              onClick={() => handleCancelTask(task._id)}
                              className="px-2 py-1 rounded-md text-xs text-slate-500 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            pagination={pagination}
            onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
          />
        </div>
      )}

      {isAdmin && (
        <TaskFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          sites={sites}
          panels={panels}
          technicians={technicians}
          onSaved={fetchTasks}
        />
      )}
    </div>
  );
}
