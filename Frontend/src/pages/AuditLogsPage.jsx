import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { dashboardApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';
import { extractErrorMessage, formatDateTime } from '../utils/formatters';

export default function AuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dashboardApi.auditLogs({
        entityType: entityType || undefined,
        page,
        limit: 15,
      });
      setLogs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [entityType, page, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">System Audit Logs</h2>
          <p className="text-sm text-slate-500">
            Immutable trail of inventory edits, task assignments, and service log submissions.
          </p>
        </div>
        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Entities</option>
          <option value="SolarPanel">Solar Panels</option>
          <option value="MaintenanceTask">Maintenance Tasks</option>
          <option value="MaintenanceRecord">Maintenance Records</option>
          <option value="Site">Sites</option>
          <option value="User">Users</option>
        </select>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading audit logs...
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No audit events found"
          description="System actions will appear here automatically."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{log.actorId?.name || 'System'}</p>
                      <p className="text-xs text-slate-500 uppercase">{log.actorId?.role}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-amber-800">{log.action}</td>
                    <td className="px-4 py-3 text-slate-700">{log.entityType}</td>
                    <td className="px-4 py-3 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
