import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading, PageTitle } from '../components/ui.jsx';
import { PriorityBadge, StatusBadge, Tag, TrendBadge, WarningBadge } from '../components/Badges.jsx';
import { ArrowRightIcon, LockIcon } from '../components/Icons.jsx';
import { dateTime, moodEmoji, shortDate, timeAgo } from '../lib/format.js';

const ALERT_TYPE_LABEL = {
  wellbeing: ['Wellbeing Alert', 'bg-[#F5B942]/25 text-amber-950 ring-[#F5B942]'],
  inactivity: ['Inactivity Alert', 'bg-blue-50 text-[#2563EB] ring-blue-200'],
  safety: ['Urgent Safety Alert', 'bg-[#F28B82]/30 text-rose-950 ring-[#F28B82]'],
};

const ALERT_STATUS_STYLE = {
  new: 'bg-blue-50 text-[#2563EB] ring-blue-200',
  reviewed: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  contacted: 'bg-teal-50 text-teal-800 ring-teal-200',
  'follow-up-scheduled': 'bg-amber-50 text-amber-900 ring-amber-200',
  escalated: 'bg-[#F28B82]/25 text-rose-900 ring-[#F28B82]',
  resolved: 'bg-[#14B8A6]/15 text-teal-900 ring-[#14B8A6]/40',
};

function trendKey(label) {
  if (label === 'Improving') return 'improving';
  if (label === 'Declining') return 'worsening';
  if (label === 'Building baseline') return 'insufficient';
  return 'stable';
}

export default function MentorCases() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('monitoring');
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.mentorOverview(user.id).then(setData), [user.id]);
  useEffect(() => {
    load();
  }, [load]);

  async function markAllRead() {
    await api.markNotificationsRead(user.id);
    await load();
  }

  async function simulateInactivity(days) {
    setBusy(true);
    try {
      const res = await api.simulateInactivity(days);
      setFlash({
        tone: res.alerts.length ? 'warning' : 'success',
        text: res.alerts.length
          ? `Inactivity check (+${days} days): generated/upgraded ${res.alerts.length} inactivity alert(s) for assigned students.`
          : `Inactivity check (+${days} days): no new inactivity alerts needed (approved leave and active students respected).`,
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function simulate48h() {
    setBusy(true);
    try {
      const { escalated, escalatedAlerts } = await api.simulateEscalation();
      const total = escalated.length + (escalatedAlerts?.length ?? 0);
      setFlash(
        total
          ? {
              tone: 'warning',
              text: `48-hour escalation check: escalated ${escalated.length} unanswered case(s) and ${escalatedAlerts?.length ?? 0} unreviewed alert(s) to Dr. K. Menon. Urgent P1 safety alerts never wait for 48h.`,
            }
          : { tone: 'success', text: 'No overdue ordinary cases or alerts past 48 hours.' },
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Loading />;
  const { metrics, students, alerts, notifications, cases } = data;
  const activeAlerts = alerts.filter((a) => a.status !== 'resolved');
  const activeCases = cases.filter((c) => c.status !== 'resolved');
  const unread = notifications.filter((n) => !n.readAt);

  const statCards = [
    { label: 'Total assigned students', value: metrics.totalAssignedStudents, cls: 'text-[#102A43]' },
    { label: 'Students requiring attention', value: metrics.studentsRequiringAttention, cls: metrics.studentsRequiringAttention ? 'text-[#F5B942]' : 'text-[#14B8A6]' },
    { label: 'New wellbeing alerts', value: metrics.newWellbeingAlerts, cls: metrics.newWellbeingAlerts ? 'text-[#F5B942]' : 'text-[#102A43]' },
    { label: 'Inactivity alerts', value: metrics.inactivityAlerts, cls: metrics.inactivityAlerts ? 'text-[#2563EB]' : 'text-[#102A43]' },
    { label: 'Urgent safety alerts', value: metrics.urgentSafetyAlerts, cls: metrics.urgentSafetyAlerts ? 'text-rose-700' : 'text-[#102A43]' },
    { label: 'Pending follow-ups', value: metrics.pendingFollowUps, cls: metrics.pendingFollowUps ? 'text-[#F5B942]' : 'text-[#14B8A6]' },
    { label: 'Recently contacted', value: metrics.recentlyContactedStudents, cls: 'text-[#14B8A6]' },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <PageTitle
        title="Mentor Dashboard"
        subtitle={`${user.title} · monitoring only students assigned to you`}
      />

      {/* 7 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {statCards.map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 leading-snug">{s.label}</p>
            <p className={`mt-1.5 text-2xl font-bold ${s.cls}`}>{s.value}</p>
          </Card>
        ))}
      </div>

      <Flash tone={flash?.tone} onClose={() => setFlash(null)}>{flash?.text}</Flash>

      {/* Automated In-App Notifications */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#102A43]">Automated Mentor Notifications</h2>
            {unread.length > 0 && (
              <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-xs font-semibold text-white">
                {unread.length} unread
              </span>
            )}
          </div>
          {unread.length > 0 && (
            <button onClick={markAllRead} className="text-xs font-semibold text-[#2563EB] hover:underline">
              Mark all as read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">
            No notifications yet. Notifications appear automatically when an assigned student shows a concerning check-in trend, misses check-ins for 3+ days, or submits a safety disclosure.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {notifications.slice(0, 8).map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 text-sm ${
                  n.alertType === 'safety'
                    ? 'border-[#F28B82] bg-rose-50/50'
                    : !n.readAt
                      ? 'border-blue-200 bg-blue-50/40'
                      : 'border-slate-200 bg-[#F6F8FB]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#102A43]">
                      {n.studentName} ({n.studentId})
                    </span>
                    <PriorityBadge priority={n.priority} />
                    <Tag className={ALERT_TYPE_LABEL[n.alertType]?.[1] ?? ''}>
                      {ALERT_TYPE_LABEL[n.alertType]?.[0] ?? n.alertType}
                    </Tag>
                    {!n.readAt && <span className="h-2 w-2 rounded-full bg-[#2563EB]" title="Unread" />}
                  </div>
                  <span className="text-xs text-slate-500">{dateTime(n.createdAt)}</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-700">
                  <strong>Reason:</strong> {n.reason}
                </p>
                {n.observations?.length > 0 && (
                  <p className="mt-1 text-xs text-slate-600">
                    <strong>Observations:</strong> {n.observations.join(' · ')}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-teal-900">
                    <strong>Recommended next action:</strong> {n.recommendedAction}
                  </span>
                  <Link to={`/mentor/alerts/${n.alertId}`} className="font-semibold text-[#2563EB] hover:underline">
                    Review alert →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-white p-1 ring-1 ring-slate-200">
          {[
            ['monitoring', `Assigned Students (${students.length})`],
            ['alerts', `Alerts (${activeAlerts.length} active / ${alerts.length} total)`],
            ['cases', `Support Requests (${activeCases.length} active / ${cases.length} total)`],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                tab === k ? 'bg-[#102A43] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <LockIcon className="h-3.5 w-3.5" />
          Scoped strictly to your assigned students
        </span>
      </div>

      {/* Tab 1: Student Monitoring Table */}
      {tab === 'monitoring' && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Student Name</th>
                <th className="px-4 py-3 font-semibold">Latest Check-in</th>
                <th className="px-4 py-3 font-semibold">Wellbeing Trend</th>
                <th className="px-4 py-3 font-semibold">Alert Type</th>
                <th className="px-4 py-3 font-semibold">Priority</th>
                <th className="px-4 py-3 font-semibold">Last Activity</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.studentId} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3.5">
                    <Link to={`/mentor/students/${s.studentId}`} className="font-semibold text-[#102A43] hover:text-[#2563EB] hover:underline">
                      {s.studentName}
                    </Link>
                    <p className="text-xs text-slate-500">{s.program}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    {s.latestCheckinAt ? (
                      <>
                        <span className="font-medium text-[#102A43]">
                          {moodEmoji(s.latestMood)} {s.latestMood}
                        </span>
                        <p className="text-slate-500">{shortDate(s.latestCheckinAt)}</p>
                      </>
                    ) : (
                      <span className="text-slate-400">None yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col items-start gap-1">
                      <TrendBadge status={trendKey(s.wellbeingTrend)} />
                      <WarningBadge level={s.wellbeingLevel} label={s.wellbeingStatus} />
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {s.activeAlertType ? (
                      <Tag className={ALERT_TYPE_LABEL[s.activeAlertType]?.[1] ?? ''}>
                        {ALERT_TYPE_LABEL[s.activeAlertType]?.[0] ?? s.activeAlertType}
                      </Tag>
                    ) : (
                      <span className="text-xs text-slate-400">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {s.activeAlertId ? <PriorityBadge priority={s.highestPriority} /> : <span className="text-xs text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {s.lastActivityAt ? timeAgo(s.lastActivityAt) : '—'}
                    {s.consecutiveInactiveDays >= 3 && (
                      <p className="font-medium text-[#2563EB]">{s.consecutiveInactiveDays}d inactive</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="flex justify-end gap-2">
                      {s.activeAlertId && (
                        <Link to={`/mentor/alerts/${s.activeAlertId}`}>
                          <Button variant="secondary" className="px-2.5 py-1.5 text-xs">
                            Alert
                          </Button>
                        </Link>
                      )}
                      <Link to={`/mentor/students/${s.studentId}`}>
                        <Button variant="primary" className="px-2.5 py-1.5 text-xs">
                          Profile
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Tab 2: Alerts Queue */}
      {tab === 'alerts' && (
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">
              No automated alerts generated yet for your assigned students.
            </Card>
          ) : (
            alerts.map((a) => (
              <Card key={a.id} className={a.type === 'safety' ? 'border-[#F28B82] bg-rose-50/30' : ''}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/mentor/alerts/${a.id}`} className="text-base font-semibold text-[#102A43] hover:text-[#2563EB] hover:underline">
                        {a.studentName}
                      </Link>
                      <Tag className={ALERT_TYPE_LABEL[a.type]?.[1] ?? ''}>{ALERT_TYPE_LABEL[a.type]?.[0] ?? a.type}</Tag>
                      <PriorityBadge priority={a.priority} />
                      <Tag className={ALERT_STATUS_STYLE[a.status] ?? ''}>{a.status}</Tag>
                    </div>
                    <p className="text-sm text-slate-700">{a.reason}</p>
                    <p className="text-xs text-slate-500">
                      Generated {dateTime(a.createdAt)} · {a.recommendedAction}
                    </p>
                  </div>
                  <Link to={`/mentor/alerts/${a.id}`}>
                    <Button className="text-xs">
                      Open Alert &amp; Intervene
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Consent-Based Support Requests */}
      {tab === 'cases' && (
        <div className="space-y-3">
          {cases.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">No consent-based support requests assigned to you.</Card>
          ) : (
            cases.map((c) => (
              <Card key={c.id} className={c.status === 'escalated' ? 'border-[#F28B82] bg-rose-50/30' : ''}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/mentor/cases/${c.id}`} className="text-base font-semibold text-[#102A43] hover:text-[#2563EB] hover:underline">
                        {c.studentName}
                      </Link>
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} contactedAt={c.contactedAt} />
                    </div>
                    <p className="text-sm text-slate-700">{c.summary?.text?.split('\n')[0]}</p>
                    <p className="text-xs text-slate-500">
                      {c.category} · Received {dateTime(c.createdAt)} ({timeAgo(c.createdAt)})
                    </p>
                  </div>
                  <Link to={`/mentor/cases/${c.id}`}>
                    <Button variant="secondary" className="text-xs">
                      Open Case Details
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Demonstration Controls */}
      <Card className="border-dashed border-slate-300 bg-slate-50/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#102A43]">
              Demonstration Controls · Inactivity &amp; 48h Escalation Jobs
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Run the background inactivity monitor (+3d warning, +5d priority) or the 48-hour escalation check for unanswered requests and alerts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="text-xs" disabled={busy} onClick={() => simulateInactivity(3)}>
              Demo: Simulate 3d inactivity
            </Button>
            <Button variant="secondary" className="text-xs" disabled={busy} onClick={() => simulateInactivity(5)}>
              Demo: Simulate 5d inactivity
            </Button>
            <Button variant="secondary" className="text-xs" disabled={busy} onClick={simulate48h}>
              Demo: Simulate 48h escalation
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
