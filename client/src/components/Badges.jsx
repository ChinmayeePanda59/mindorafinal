const PRIORITY = {
  P1: ['P1 Urgent', 'bg-[#F28B82]/25 text-rose-900 ring-[#F28B82]'],
  P2: ['P2 High', 'bg-[#F5B942]/25 text-amber-950 ring-[#F5B942]'],
  P3: ['P3 Moderate', 'bg-amber-50 text-amber-900 ring-amber-200'],
  P4: ['P4 Routine', 'bg-slate-100 text-slate-700 ring-slate-200'],
};

const STATUS = {
  open: ['Submitted', 'bg-blue-50 text-[#2563EB] ring-blue-200'],
  assigned: ['Assigned', 'bg-indigo-50 text-indigo-800 ring-indigo-200'],
  contacted: ['Contacted', 'bg-teal-50 text-teal-800 ring-teal-200'],
  reopened: ['Reopened', 'bg-amber-50 text-amber-900 ring-amber-200'],
  escalated: ['Escalated', 'bg-[#F28B82]/25 text-rose-900 ring-[#F28B82]'],
  resolved: ['Resolved', 'bg-[#14B8A6]/15 text-teal-900 ring-[#14B8A6]/40'],
};

const WARNING_STYLE = {
  normal: ['Normal', 'bg-[#14B8A6]/15 text-teal-900 ring-[#14B8A6]/40', 'bg-[#14B8A6]'],
  emerging: ['Emerging Concern', 'bg-[#F5B942]/25 text-amber-950 ring-[#F5B942]', 'bg-[#F5B942]'],
  attention: ['Needs Attention', 'bg-[#F28B82]/25 text-rose-950 ring-[#F28B82]', 'bg-rose-500'],
};

const TREND_STYLE = {
  improving: ['Improving', 'bg-[#14B8A6]/15 text-teal-900 ring-[#14B8A6]/40'],
  stable: ['Stable', 'bg-blue-50 text-[#2563EB] ring-blue-200'],
  worsening: ['Declining', 'bg-[#F5B942]/25 text-amber-950 ring-[#F5B942]'],
  insufficient: ['Building baseline', 'bg-slate-100 text-slate-600 ring-slate-200'],
};

const base = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap';

export function PriorityBadge({ priority }) {
  const [label, cls] = PRIORITY[priority] ?? [priority, PRIORITY.P4[1]];
  return <span className={`${base} ${cls}`}>{label}</span>;
}

export function StatusBadge({ status, contactedAt }) {
  const effectiveKey = status === 'assigned' && contactedAt ? 'contacted' : status;
  const [label, cls] = STATUS[effectiveKey] ?? [status, STATUS.open[1]];
  return <span className={`${base} ${cls}`}>{label}</span>;
}

export function WarningBadge({ level = 'normal', label }) {
  const [defaultLabel, cls, dot] = WARNING_STYLE[level] ?? WARNING_STYLE.normal;
  return (
    <span className={`${base} ${cls}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
      {label ?? defaultLabel}
    </span>
  );
}

export function TrendBadge({ status = 'stable' }) {
  const [label, cls] = TREND_STYLE[status] ?? TREND_STYLE.stable;
  return <span className={`${base} ${cls}`}>{label}</span>;
}

export function Tag({ children, className = 'bg-slate-100 text-slate-700 ring-slate-200' }) {
  return <span className={`${base} font-medium ${className}`}>{children}</span>;
}
