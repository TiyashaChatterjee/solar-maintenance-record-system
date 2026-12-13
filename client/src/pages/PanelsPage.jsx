import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Cpu, Edit, Trash2, Eye } from 'lucide-react';
import { panelApi, siteApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/common/StatusBadge';
import Pagination from '../components/common/Pagination';
import EmptyState from '../components/common/EmptyState';
import PanelFormModal from '../components/panels/PanelFormModal';
import { extractErrorMessage, formatDate } from '../utils/formatters';

export default function PanelsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [panels, setPanels] = useState([]);
  const [sites, setSites] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    siteId: '',
    status: '',
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPanel, setEditingPanel] = useState(null);

  const fetchPanels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await panelApi.list({
        search: filters.search || undefined,
        siteId: filters.siteId || undefined,
        status: filters.status || undefined,
        page: filters.page,
        limit: 10,
      });
      setPanels(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    siteApi.list().then(setSites).catch(() => {});
  }, []);

  useEffect(() => {
    fetchPanels();
  }, [fetchPanels]);

  const handleArchive = async (panel) => {
    if (!window.confirm(`Archive solar panel ${panel.panelCode}?`)) return;
    try {
      await panelApi.archive(panel._id);
      showToast(`Panel ${panel.panelCode} archived.`);
      fetchPanels();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Solar Panel Inventory</h2>
          <p className="text-sm text-slate-500">
            Browse registered solar modules, operational status, and verified service dates.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingPanel(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400"
          >
            <Plus className="w-4 h-4" />
            Register Panel
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
            placeholder="Search panel code, serial, manufacturer..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          />
        </div>
        <select
          value={filters.siteId}
          onChange={(e) => setFilters((f) => ({ ...f, siteId: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
        >
          <option value="">All Sites</option>
          {sites.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="needs_maintenance">Needs Maintenance</option>
          <option value="under_maintenance">Under Maintenance</option>
          <option value="faulty">Faulty</option>
        </select>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading solar panels...
        </div>
      ) : panels.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="No solar panels matched"
          description="Try clearing your filters or register a new solar panel."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Panel</th>
                  <th className="px-4 py-3">Site / Zone</th>
                  <th className="px-4 py-3">Spec</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Verified Service</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {panels.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/panels/${p._id}`}
                        className="font-semibold text-slate-900 hover:text-amber-600"
                      >
                        {p.panelCode}
                      </Link>
                      <p className="text-xs text-slate-500">{p.serialNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{p.siteId?.name || '—'}</p>
                      <p className="text-xs text-slate-500">{p.zoneLabel}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{p.ratedWattage} W</p>
                      <p className="text-xs text-slate-500">
                        {p.manufacturer} · {p.model}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-700">{formatDate(p.lastMaintenanceAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/panels/${p._id}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPanel(p);
                                setModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                              title="Edit Panel"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchive(p)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                              title="Archive Panel"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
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

      <PanelFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        sites={sites}
        editingPanel={editingPanel}
        onSaved={fetchPanels}
      />
    </div>
  );
}
