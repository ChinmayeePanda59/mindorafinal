import { dateTime } from '../lib/format.js';

export default function InterventionTimeline({ stages = [], compact = false }) {
  if (!stages.length) return null;

  return (
    <div className={compact ? 'grid gap-2 sm:grid-cols-6' : 'grid gap-3 sm:grid-cols-3 lg:grid-cols-6'}>
      {stages.map((step, i) => {
        const isDone = step.status === 'completed';
        const isCurrent = step.status === 'current';
        return (
          <div
            key={step.stage}
            className={`relative rounded-xl border p-3 transition ${
              isDone
                ? 'border-teal-200 bg-teal-50/70'
                : isCurrent
                  ? 'border-blue-300 bg-blue-50/70 ring-1 ring-blue-200'
                  : 'border-slate-200 bg-slate-50/70 opacity-80'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  isDone
                    ? 'bg-[#14B8A6] text-white'
                    : isCurrent
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isDone ? '✓' : i + 1}
              </span>
              <span className="text-xs font-semibold text-[#0B1F3A] leading-tight">{step.stage}</span>
            </div>
            {!compact && (
              <>
                <p className="mt-1.5 text-[11px] text-slate-600 leading-snug">{step.detail}</p>
                {step.at && <p className="mt-1 text-[10px] text-slate-400">{step.at.length === 10 ? step.at : dateTime(step.at)}</p>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
