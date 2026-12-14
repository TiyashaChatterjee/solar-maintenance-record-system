import React from 'react';

const ACCENT_MAP = {
  amber: 'border-l-amber-500',
  emerald: 'border-l-emerald-500',
  red: 'border-l-red-500',
  sky: 'border-l-sky-500',
  slate: 'border-l-slate-400',
};

export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'amber' }) {
  return (
    <div
      className={`bg-white rounded-lg border border-slate-200 border-l-4 ${
        ACCENT_MAP[tone] || ACCENT_MAP.amber
      } px-4 py-4 flex items-start justify-between gap-3`}
    >
      <div>
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {Icon && <Icon className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />}
    </div>
  );
}
