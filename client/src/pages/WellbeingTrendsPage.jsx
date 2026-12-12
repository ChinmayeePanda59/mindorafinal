import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Loading, PageTitle } from '../components/ui.jsx';
import { TrendBadge } from '../components/Badges.jsx';
import { LockIcon } from '../components/Icons.jsx';
import { METRIC_FIELDS, MOODS, moodEmoji, shortDate } from '../lib/format.js';

const CHARTS = [
  {
    key: 'mood',
    title: 'Mood',
    color: '#2563EB',
    yTicks: [1, 2, 3, 4, 5],
    tickFmt: (v) => MOODS[v - 1]?.name ?? v,
    tooltipFmt: (v, row) => `${moodEmoji(row.mood)} ${row.mood} (${v}/5)`,
    hint: '1 = Great · 5 = Not good',
  },
  ...METRIC_FIELDS.map((m) => ({
    key: m.key,
    title: m.label,
    color: m.color,
    yTicks: [1, 2, 3, 4, 5],
    tickFmt: (v) => `${v}/5`,
    tooltipFmt: (v) => m.labels[v - 1] ?? `${v}/5`,
    hint: `1 = ${m.low} · 5 = ${m.high}`,
  })),
];

function computeOverallTrendStatus(baselines = {}) {
  const list = Object.values(baselines);
  if (list.some((b) => b.status === 'worsening')) return 'worsening';
  if (list.some((b) => b.status === 'improving')) return 'improving';
  if (list.some((b) => b.status === 'stable')) return 'stable';
  return 'insufficient';
}

export default function WellbeingTrendsPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [rangeDays, setRangeDays] = useState(30);

  const load = useCallback(async () => {
    const [checkins, warning, cases] = await Promise.all([
      api.checkins(user.id, user.id),
      api.warning(user.id, user.id),
      api.casesForStudent(user.id),
    ]);
    setData({ checkins, warning, cases });
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <Loading />;
  const { checkins, warning, cases } = data;

  const cutoff = Date.now() - rangeDays * 86400000;
  const filtered = checkins.filter((c) => new Date(c.createdAt).getTime() >= cutoff);
  const timelineByCk = new Map((warning?.warningTimeline ?? []).map((t) => [t.checkinId, t]));

  const points = filtered.map((c, idx) => {
    const tl = timelineByCk.get(c.id);
    return {
      idx,
      id: c.id,
      date: shortDate(c.createdAt),
      mood: c.mood,
      moodScore: c.score ?? MOODS.find((m) => m.name === c.mood)?.score ?? 2,
      stress: c.stress ?? null,
      sleepQuality: c.sleepQuality ?? null,
      energy: c.energy ?? null,
      motivation: c.motivation ?? null,
      level: tl?.level ?? 'normal',
      ts: new Date(c.createdAt).getTime(),
    };
  });

  // Shaded warning periods inside the selected range
  const warningBands = [];
  let bandStart = null;
  points.forEach((p, i) => {
    if (p.level !== 'normal' && bandStart === null) bandStart = i;
    if ((p.level === 'normal' || i === points.length - 1) && bandStart !== null) {
      const endIdx = p.level !== 'normal' ? i : i - 1;
      warningBands.push({
        x1: points[Math.max(0, bandStart)].date,
        x2: points[endIdx].date,
        level: points[endIdx].level,
      });
      bandStart = null;
    }
  });

  const activeOrRecentCase = [...cases]
    .filter((c) => c.source !== 'help-now')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  const interventionTime = activeOrRecentCase ? new Date(activeOrRecentCase.createdAt).getTime() : null;
  let interventionIdx = -1;
  if (interventionTime && points.length) {
    for (let i = 0; i < points.length; i += 1) {
      if (points[i].ts <= interventionTime) interventionIdx = i;
    }
  }
  const interventionDate = interventionIdx >= 0 ? points[interventionIdx]?.date : null;

  const overallStatus = computeOverallTrendStatus(warning?.baselines);
  const weekly = warning?.weeklySummary;

  return (
    <div className="space-y-6 animate-fade-up">
      <PageTitle
        title="My Wellbeing Trends"
        subtitle="Track mood, stress, sleep, energy, and motivation against your own historical baseline."
        badge={<TrendBadge status={overallStatus} />}
      >
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs" role="group" aria-label="Date range">
          {[7, 30].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRangeDays(days)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                rangeDays === days ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Last {days} days
            </button>
          ))}
        </div>
      </PageTitle>

      {/* Meaningful Changes Summary */}
      <Card className="border-slate-200 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">Summary of meaningful changes</p>
              <TrendBadge status={overallStatus} />
            </div>
            <h2 className="text-base font-semibold text-[#102A43]">{weekly?.headline}</h2>
            <p className="text-sm text-slate-600">{weekly?.body}</p>
          </div>
          <Link to="/student/check-in">
            <Button variant="secondary" className="text-xs">Log today's check-in</Button>
          </Link>
        </div>
        {weekly?.highlights?.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {weekly.highlights.map((h, i) => (
              <span key={i} className="rounded-lg bg-[#F6F8FB] px-3 py-1.5 text-xs font-medium text-[#102A43] ring-1 ring-slate-200">
                {h}
              </span>
            ))}
          </div>
        )}
      </Card>

      {/* Five Separate Interactive Charts */}
      {points.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm text-slate-600">No check-ins found in the last {rangeDays} days.</p>
          <Button className="mt-4" onClick={() => setRangeDays(30)}>Show last 30 days</Button>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {CHARTS.map((cfg) => {
            const dataKey = cfg.key === 'mood' ? 'moodScore' : cfg.key;
            const b = warning?.baselines?.[cfg.key];
            const baselineVal = b?.baselineAvg;
            const recentVal = b?.recentAvg;
            const delta = b?.delta;
            const hasValues = points.some((p) => p[dataKey] != null);

            return (
              <Card key={cfg.key} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-[#102A43]">{cfg.title}</h3>
                      <TrendBadge status={b?.status ?? 'stable'} />
                    </div>
                    <p className="text-xs text-slate-500">{cfg.hint}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {baselineVal != null && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-[#102A43]">
                        Baseline: {baselineVal}/5
                      </span>
                    )}
                    {recentVal != null && (
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-[#2563EB]">
                        Recent: {recentVal}/5 {delta != null && delta !== 0 ? `(${delta > 0 ? `+${delta}` : delta})` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {!hasValues ? (
                  <p className="py-14 text-center text-xs text-slate-400">No {cfg.title.toLowerCase()} entries in this period.</p>
                ) : (
                  <div className="h-52" role="img" aria-label={`${cfg.title} over the last ${rangeDays} days`}>
                    <ResponsiveContainer>
                      <LineChart data={points} margin={{ top: 12, right: 14, bottom: 0, left: cfg.key === 'mood' ? -4 : -18 }}>
                        <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} />
                        <YAxis
                          reversed={cfg.key === 'mood'}
                          domain={[1, 5]}
                          ticks={cfg.yTicks}
                          interval={0}
                          width={cfg.key === 'mood' ? 84 : 44}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          tickFormatter={cfg.tickFmt}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          formatter={(v, _n, item) => [cfg.tooltipFmt(v, item.payload), cfg.title]}
                          contentStyle={{ borderRadius: 12, borderColor: '#cbd5e1', fontSize: 12 }}
                        />
                        {warningBands.map((band, idx) => (
                          <ReferenceArea
                            key={idx}
                            x1={band.x1}
                            x2={band.x2}
                            fill={band.level === 'attention' ? '#F28B82' : '#F5B942'}
                            fillOpacity={0.18}
                          />
                        ))}
                        {baselineVal != null && (
                          <ReferenceLine
                            y={baselineVal}
                            stroke="#102A43"
                            strokeDasharray="5 4"
                            strokeWidth={1.6}
                            label={{ value: 'Personal baseline', position: 'insideTopRight', fill: '#102A43', fontSize: 10 }}
                          />
                        )}
                        {interventionDate && (
                          <ReferenceLine
                            x={interventionDate}
                            stroke="#14B8A6"
                            strokeDasharray="3 3"
                            strokeWidth={2}
                            label={{ value: 'Support', position: 'top', fill: '#0f766e', fontSize: 10 }}
                          />
                        )}
                        <Line
                          type="monotone"
                          isAnimationActive={false}
                          connectNulls
                          dataKey={dataKey}
                          stroke={cfg.color}
                          strokeWidth={2.5}
                          dot={(dotProps) => {
                            const { cx, cy, payload } = dotProps;
                            if (cx == null || cy == null || payload[dataKey] == null) return null;
                            const fill =
                              payload.level === 'attention'
                                ? '#F28B82'
                                : payload.level === 'emerging'
                                  ? '#F5B942'
                                  : cfg.color;
                            return <circle key={payload.id} cx={cx} cy={cy} r={4.5} fill={fill} stroke="#fff" strokeWidth={2} />;
                          }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  Dashed line = your personal baseline · Shaded bands = warning periods ({points.length} check-ins shown)
                </p>
              </Card>
            );
          })}
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <LockIcon className="h-3.5 w-3.5" />
        Only you can view your full trends. Staff only see metrics you explicitly consent to share.
      </p>
    </div>
  );
}
