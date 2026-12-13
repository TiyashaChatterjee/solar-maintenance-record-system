import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, FileCheck2, Printer, Plus } from 'lucide-react';
import { recordApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';
import RecordDetailModal from '../components/records/RecordDetailModal';
import { extractErrorMessage, formatDate, formatLabel } from '../utils/formatters';

export default function RecordsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';
  const [searchParams] = useSearchParams();

  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const [filters, setFilters] = useState({
    conditionFound: '',
    verificationStatus: searchParams.get('verificationStatus') || '',
    targetScope: '',
    from: '',
    to: '',
    page: 1,
  });

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await recordApi.list({
        conditionFound: filters.conditionFound || undefined,
        verificationStatus: filters.verificationStatus || undefined,
        targetScope: filters.targetScope || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
        page: filters.page,
        limit: 12,
      });
      setRecords(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleExportCsv = async () => {
    try {
      const blob = await recordApi.exportCsv({
        conditionFound: filters.conditionFound || undefined,
        verificationStatus: filters.verificationStatus || undefined,
        targetScope: filters.targetScope || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'solar-maintenance-records.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CSV report downloaded.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Maintenance Service Records</h2>
          <p className="text-sm text-slate-500">
            Auditable log of inspections, 6-point electrical readings, and Admin verification.
          </p>
        </div>
        <div className="no-print flex items-center gap-2 flex-wrap">
          <Link
            to="/records/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
          >
            <Plus className="w-4 h-4" />
            Log Inspection
          </Link>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
            </>
          )}
        </div>
      </div>

      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={filters.verificationStatus}
          onChange={(e) =>
            setFilters((f) => ({ ...f, verificationStatus: e.target.value, page: 1 }))
          }
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Verification States</option>
          <option value="pending_verification">Pending Verification</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          value={filters.targetScope}
          onChange={(e) => setFilters((f) => ({ ...f, targetScope: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Scopes</option>
          <option value="panel">Panel-Specific</option>
          <option value="site">Site-Wide</option>
        </select>
        <select
          value={filters.conditionFound}
          onChange={(e) => setFilters((f) => ({ ...f, conditionFound: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Conditions</option>
          <option value="good">Good</option>
          <option value="minor_wear">Minor Wear</option>
          <option value="degraded">Degraded</option>
          <option value="damaged">Damaged</option>
        </select>
        <input
          type="date"
          value={filters.from}
          onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value, page: 1 }))}
          aria-label="From date"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={filters.to}
          onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value, page: 1 }))}
          aria-label="To date"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading maintenance records...
        </div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No service records found"
          description="No logs match your current filters."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Target & Site</th>
                  <th className="px-4 py-3">Performed By</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Condition & Verification</th>
                  <th className="px-4 py-3 text-right no-print">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {records.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{formatDate(rec.performedAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={rec.targetScope} />
                        {rec.panelId ? (
                          <Link
                            to={`/panels/${rec.panelId._id}`}
                            className="font-semibold text-slate-900 hover:text-amber-600"
                          >
                            {rec.panelId.panelCode}
                          </Link>
                        ) : (
                          <span className="font-semibold text-slate-900">Site-Wide</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{rec.siteId?.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{rec.performedBy?.name}</p>
                      {rec.submittedBy?._id !== rec.performedBy?._id && (
                        <p className="text-xs text-slate-500">
                          Submitted by {rec.submittedBy?.name}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{formatLabel(rec.maintenanceType)}</p>
                      <p className="text-xs text-slate-500">
                        {rec.taskId?.taskCode || 'Ad-hoc Inspection'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusBadge value={rec.conditionFound} />
                        <StatusBadge value={rec.verificationStatus} />
                        {rec.readings?.powerAfter != null && (
                          <span className="text-xs text-slate-500">
                            {rec.readings.powerAfter} W
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() => setSelectedRecord(rec)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {isAdmin && rec.verificationStatus === 'pending_verification'
                          ? 'Review'
                          : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            pagination={pagination}
            onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
          />
        </div>
      )}

      <RecordDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onUpdated={fetchRecords}
      />
    </div>
  );
}
