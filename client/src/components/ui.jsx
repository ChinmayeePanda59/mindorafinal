export function Card({ className = '', children, ...rest }) {
  return (
    <div className={`rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all ${className}`} {...rest}>
      {children}
    </div>
  );
}

const VARIANTS = {
  primary: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:bg-[#2563EB]/50 shadow-xs',
  secondary: 'border border-slate-300 bg-white text-[#102A43] hover:bg-slate-50 disabled:opacity-50',
  navy: 'bg-[#102A43] text-white hover:bg-[#0B1F3A] disabled:opacity-50',
  teal: 'bg-[#14B8A6] text-white hover:bg-teal-600 disabled:opacity-50',
  ghost: 'text-slate-600 hover:bg-slate-100 disabled:opacity-50',
  danger: 'bg-[#F28B82] text-[#102A43] font-semibold hover:bg-rose-400 disabled:opacity-60',
  urgent: 'bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60',
};

export function Button({ variant = 'primary', className = '', ...rest }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed ${VARIANTS[variant] ?? VARIANTS.primary} ${className}`}
      {...rest}
    />
  );
}

export function Flash({ children, tone = 'success', onClose }) {
  if (!children) return null;
  const tones = {
    success: 'border-teal-200 bg-teal-50 text-teal-950',
    info: 'border-blue-200 bg-blue-50 text-[#102A43]',
    warning: 'border-[#F5B942]/60 bg-amber-50 text-amber-950',
    error: 'border-[#F28B82] bg-rose-50 text-rose-950',
  };
  return (
    <div role="status" className={`animate-fade-up flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${tones[tone] ?? tones.success}`}>
      <span>{children}</span>
      {onClose && (
        <button onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Dismiss">
          ✕
        </button>
      )}
    </div>
  );
}

export function Loading({ label = 'Loading…' }) {
  return <p className="py-12 text-center text-sm text-slate-500">{label}</p>;
}

export function PageTitle({ title, subtitle, badge, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#102A43] sm:text-3xl">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
