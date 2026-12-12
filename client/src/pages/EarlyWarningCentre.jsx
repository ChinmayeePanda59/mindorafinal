import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Loading, PageTitle } from '../components/ui.jsx';
import { PriorityBadge, Tag, WarningBadge } from '../components/Badges.jsx';
import { ArrowRightIcon } from '../components/Icons.jsx';
import { shortDate } from '../lib/format.js';

export default function EarlyWarningCentre() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [warning, setWarning] = useState(null);

  const load = useCallback(() => api.warning(user.id, user.id).then(setWarning), [user.id]);
  useEffect(() => {
    load();
  }, [load]);

  if (!warning) return <Loading />;

  const exp = warning.explanation;
  const priorityLabel = warning.suggestedPriority ?? 'P4';
  const metricPairs = [
    {
      key: 'mood',
      label: 'Mood',
      baseline: warning.baselineLabel ? `${warning.baselineLabel} (${warning.baseline}/5)` : 'Building',
      recent: warning.recentLabel ? `${warning.recentLabel} (${warning.recentAvg}/5)` : '—',
      status: warning.baselines?.mood?.status ?? 'stable',
      note: '1 Great – 5 Not good',
    },
    {
      key: 'stress',
      label: 'Stress level',
      baseline: warning.baselines?.stress?.baselineAvg != null ? `${warning.baselines.stress.baselineAvg}/5` : '—',
      recent: warning.baselines?.stress?.recentAvg != null ? `${warning.baselines.stress.recentAvg}/5` : '—',
      status: warning.baselines?.stress?.status ?? 'stable',
      note: '1 Low – 5 High',
    },
    {
      key: 'sleepQuality',
      label: 'Sleep quality',
      baseline: warning.baselines?.sleepQuality?.baselineAvg != null ? `${warning.baselines.sleepQuality.baselineAvg}/5` : '—',
      recent: warning.baselines?.sleepQuality?.recentAvg != null ? `${warning.baselines.sleepQuality.recentAvg}/5` : '—',
      status: warning.baselines?.sleepQuality?.status ?? 'stable',
      note: '1 Poor – 5 Restful',
    },
    {
      key: 'energy',
      label: 'Energy level',
      baseline: warning.baselines?.energy?.baselineAvg != null ? `${warning.baselines.energy.baselineAvg}/5` : '—',
      recent: warning.baselines?.energy?.recentAvg != null ? `${warning.baselines.energy.recentAvg}/5` : '—',
      status: warning.baselines?.energy?.status ?? 'stable',
      note: '1 Exhausted – 5 Energised',
    },
    {
      key: 'motivation',
      label: 'Motivation',
      baseline: warning.baselines?.motivation?.baselineAvg != null ? `${warning.baselines.motivation.baselineAvg}/5` : '—',
      recent: warning.baselines?.motivation?.recentAvg != null ? `${warning.baselines.motivation.recentAvg}/5` : '—',
      status: warning.baselines?.motivation?.status ?? 'stable',
      note: '1 Low – 5 High',
    },
  ];

  const bannerAccent =
    warning.level === 'attention'
      ? 'border-[#F28B82] bg-rose-50/40'
      : warning.level === 'emerging'
        ? 'border-[#F5B942] bg-amber-50/40'
        : 'border-[#14B8A6] bg-teal-50/30';

  return (
    <div className="space-y-6 animate-fade-up">
      <PageTitle
        title="Early Warning Centre"
        subtitle="Transparent wellbeing signals comparing your recent check-ins only against your own historical baseline."
        badge={<WarningBadge level={warning.level} label={warning.levelLabel} />}
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => navigate('/student/trends')}>
            View 5 trend charts
          </Button>
          <Button onClick={() => navigate('/student/next-steps')}>
            Suggested Next Steps
            <ArrowRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </PageTitle>

      {/* Status, Priority, and Core Explanation */}
      <Card className={`space-y-5 ${bannerAccent}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <WarningBadge level={warning.level} label={warning.levelLabel} />
            <PriorityBadge priority={priorityLabel} />
            <Tag className="bg-white text-[#102A43] ring-slate-200">
              {warning.periodLabel}
            </Tag>
          </div>
          <span className="text-xs font-medium text-slate-600">
            Based on {warning.checkinCount} personal check-in{warning.checkinCount === 1 ? '' : 's'}
          </span>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-[#102A43]">{exp?.whatChanged}</h2>
          <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{exp?.plainSummary}</p>
        </div>

        {/* Indicators that changed */}
        {warning.indicators?.length > 0 ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Indicators that shifted</p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {warning.indicators.map((ind) => (
                <div key={ind.key} className="rounded-xl border border-[#F5B942]/60 bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#102A43]">{ind.label}</span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      {ind.direction === 'up' ? '↑ Elevated' : '↓ Declined'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{ind.summary}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-white/80 px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">
            No sustained shifts detected. One isolated tough day or skipped check-ins do not trigger a warning.
          </p>
        )}
      </Card>

      {/* Personal Baseline vs Recent Values */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#102A43]">Personal baseline versus recent check-ins</h2>
          <p className="text-xs text-slate-500">
            Baseline is calculated from your earlier established check-ins, never compared against other students.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {metricPairs.map((m) => (
            <div
              key={m.key}
              className={`rounded-xl border p-3.5 ${
                m.status === 'worsening'
                  ? 'border-[#F5B942] bg-amber-50/40'
                  : m.status === 'improving'
                    ? 'border-[#14B8A6] bg-teal-50/40'
                    : 'border-slate-200 bg-[#F6F8FB]'
              }`}
            >
              <p className="text-xs font-semibold text-[#102A43]">{m.label}</p>
              <div className="mt-2.5 space-y-1 text-xs">
                <p className="text-slate-500">
                  Baseline: <strong className="text-slate-800">{m.baseline}</strong>
                </p>
                <p className="text-slate-500">
                  Recent: <strong className="text-[#102A43]">{m.recent}</strong>
                </p>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">{m.note}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Why the System Generated This Warning + Suggested Next Action */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-[#102A43]">Why this signal was generated</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="rounded-xl bg-[#F6F8FB] p-3">
              <dt className="text-xs font-semibold text-slate-500">Compared against</dt>
              <dd className="mt-0.5 text-slate-800">{exp?.baselineCompared}</dd>
            </div>
            <div className="rounded-xl bg-[#F6F8FB] p-3">
              <dt className="text-xs font-semibold text-slate-500">Duration &amp; pattern</dt>
              <dd className="mt-0.5 text-slate-800">{exp?.period} — {exp?.whyGenerated}</dd>
            </div>
          </dl>
          <p className="text-xs text-slate-500">
            Important: {warning.disclaimer}
          </p>
        </Card>

        <Card className="flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#102A43]">Recommended next action</h2>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{exp?.nextStep}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={() => navigate('/student/next-steps')}>Review Suggested Next Steps</Button>
            <Button variant="secondary" onClick={() => navigate('/student/support')}>
              Request Human Support
            </Button>
          </div>
        </Card>
      </div>

      {/* Timeline of Warning Status Changes */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#102A43]">Timeline of warning status changes</h2>
          <p className="text-xs text-slate-500">How your signal evolved across each saved check-in.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(warning.warningTimeline ?? []).map((step) => (
            <div key={step.checkinId} className="rounded-xl border border-slate-200 bg-[#F6F8FB] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#102A43]">{shortDate(step.date)}</span>
                <WarningBadge level={step.level} label={step.levelLabel} />
              </div>
              <p className="mt-2 text-slate-600 leading-snug">{step.summary}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
