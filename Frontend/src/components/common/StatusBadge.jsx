import React from 'react';
import { formatLabel } from '../../utils/formatters';

const COLOR_MAP = {
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  good: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  verified: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  site: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  panel: 'bg-cyan-100 text-cyan-800 border-cyan-200',

  needs_maintenance: 'bg-amber-100 text-amber-800 border-amber-200',
  minor_wear: 'bg-amber-100 text-amber-800 border-amber-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  pending_verification: 'bg-amber-100 text-amber-800 border-amber-200',
  awaiting_verification: 'bg-purple-100 text-purple-800 border-purple-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',

  under_maintenance: 'bg-sky-100 text-sky-800 border-sky-200',
  in_progress: 'bg-sky-100 text-sky-800 border-sky-200',

  degraded: 'bg-orange-100 text-orange-800 border-orange-200',
  needs_follow_up: 'bg-orange-100 text-orange-800 border-orange-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',

  faulty: 'bg-red-100 text-red-800 border-red-200',
  damaged: 'bg-red-100 text-red-800 border-red-200',
  blocked: 'bg-red-100 text-red-800 border-red-200',
  rejected: 'bg-red-100 text-red-800 border-red-200',
  critical: 'bg-red-100 text-red-800 border-red-200',
  overdue: 'bg-red-100 text-red-800 border-red-200',

  decommissioned: 'bg-slate-200 text-slate-600 border-slate-300',
  cancelled: 'bg-slate-200 text-slate-600 border-slate-300',
};

const LABEL_MAP = {
  needs_follow_up: 'Needs Follow-up',
  awaiting_verification: 'Awaiting Verification',
  pending_verification: 'Pending Verification',
};

export default function StatusBadge({ value, label }) {
  const classes = COLOR_MAP[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-medium border ${classes}`}
    >
      {label || LABEL_MAP[value] || formatLabel(value)}
    </span>
  );
}
