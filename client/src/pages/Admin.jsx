import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../lib/api.js';
import { Card, Flash, Loading, PageTitle } from '../components/ui.jsx';
import { LockIcon } from '../components/Icons.jsx';
import { dateTime } from '../lib/format.js';

const HIDDEN = 'Hidden (<5)';

function Stat({ label, value, unit, hint }) {
  const hidden = value == null;
  return (
    <Card>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 text-3xl font-bold tracking-tight ${hidden ? 'text-slate-400' : 'text-[#102A43]'}`}>
        {hidden ? HIDDEN : value}
        {!hidden && unit && <span className="ml-1 text-base font-normal text-slate-500">{unit}</span>}
      </p>
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

export default function Admin() {
  const [a, setA] = useState(null);
  const [roster, setRoster] = useState(null);
  const [logs, setLogs] = useState([]);
  const [flash, setFlash] = useState(null);

  const load = useCallback(async () => {
    const [analytics, assignments, auditLogs] = await Promise.all([
      api.analytics(),
      api.adminAssignments(),
      api.auditLogs(),
    ]);
    setA(analytics);
    setRoster(assignments);
    setLogs(auditLogs);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function assignMentor(studentId, mentorId) {
    const updated = await api.updateAssignment(studentId, { mentorId });
    setFlash({ tone: 'success', text: `Assigned ${updated.name} to ${updated.mentorName}.` });
    load();
  }

  async function updateLeave(studentId, approvedLeaveUntil) {
    const updated = await api.updateAssignment(studentId, { approvedLeaveUntil });
    setFlash({
      tone: 'success',
      text: updated.approvedLeaveUntil
        ? `Approved leave recorded for ${updated.name} until ${updated.approvedLeaveUntil}. Inactivity alerts paused.`
        : `Cleared approved leave for ${updated.name}.`,
    });
    load();
  }

  if (!a || !roster) return <Loading />;

  const shownCats = a.byCategory.filter((g) => !g.hidden);
  const hiddenCats = a.byCategory.filter((g) => g.hidden);

  return (
    <div className="space-y-6 animate-fade-up">
      <PageTitle
        title="Institution Overview"
        subtitle="Privacy-protected aggregate totals and mentor roster assignments. Individual check-ins and private notes are never accessible here."
      />

      <Flash tone={flash?.tone} onClose={() => setFlash(null)}>{flash?.text}</Flash>

      {/* Aggregate Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Total check-ins" value={a.totalCheckins} hint="Across participating students (demo data)" />
        <Stat label="Active support requests" value={a.pending} hint="Open, assigned, reopened, or escalated" />
        <Stat label="Follow-up completion" value={a.followUpRate} unit="%" hint='Students who answered "Did this support help you?"' />
        <Stat label="Resolved cases" value={a.resolved} hint={`Out of ${a.totalRequests ?? HIDDEN} total requests`} />
        <Stat label="Average response time" value={a.avgResponseHours} unit="hours" hint="Target: within 48 hours" />
        <Stat label="Escalated after 48h" value={a.escalated} hint="Suppressed whenever fewer than 5" />
      </div>

      {/* Aggregate Warning Trends & Department Patterns */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-[#102A43]">Aggregate warning trends</h2>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <LockIcon className="h-3.5 w-3.5" />
              Suppressed &lt;{a.minGroupSize}
            </span>
          </div>
          <div className="space-y-2.5">
            {(a.warningTrends ?? []).map((w) => (
              <div key={w.level} className="flex items-center justify-between rounded-xl bg-[#F6F8FB] px-4 py-3 text-sm">
                <span className="font-medium text-[#102A43]">{w.label}</span>
                <span className={`font-semibold tabular-nums ${w.hidden ? 'text-slate-400' : 'text-[#102A43]'}`}>
                  {w.hidden ? HIDDEN : `${w.count} students`}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-[#102A43]">Department-level patterns</h2>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <LockIcon className="h-3.5 w-3.5" />
              Suppressed &lt;{a.minGroupSize}
            </span>
          </div>
          <div className="space-y-2.5">
            {(a.byDepartment ?? []).map((d) => (
              <div key={d.department} className="flex items-center justify-between rounded-xl bg-[#F6F8FB] px-4 py-3 text-sm">
                <span className="font-medium text-[#102A43]">{d.department}</span>
                <span className={`font-semibold tabular-nums ${d.hidden ? 'text-slate-400' : 'text-[#102A43]'}`}>
                  {d.hidden ? HIDDEN : `${d.count} requests`}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Category Chart & Table */}
      <Card>
        <h2 className="font-semibold text-[#102A43]">Support requests by category</h2>
        <div className="mt-4 h-64" role="img" aria-label="Bar chart of support requests by category">
          <ResponsiveContainer>
            <BarChart data={shownCats} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                formatter={(v) => [v, 'Requests']}
                contentStyle={{ borderRadius: 12, borderColor: '#cbd5e1', fontSize: 12 }}
              />
              <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <table className="mt-4 w-full text-sm">
          <caption className="sr-only">Requests by category</caption>
          <tbody className="divide-y divide-slate-100">
            {a.byCategory.map((g) => (
              <tr key={g.category}>
                <td className="py-2.5 text-slate-700">{g.category}</td>
                <td className={`py-2.5 text-right tabular-nums ${g.hidden ? 'text-slate-400' : 'font-semibold text-[#102A43]'}`}>
                  {g.hidden ? HIDDEN : g.count}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {hiddenCats.length > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <LockIcon className="h-3.5 w-3.5" />
            {hiddenCats.map((g) => g.category).join(', ')}: fewer than {a.minGroupSize} requests, suppressed on the server to protect privacy.
          </p>
        )}
      </Card>

      {/* Student-Mentor Assignment & Approved Leave Safeguards */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-[#102A43]">Student–Mentor Assignments &amp; Leave Safeguards</h2>
            <p className="text-xs text-slate-500">
              Assign or reassign faculty mentors and record approved leave (which pauses inactivity alerts). No wellbeing data is shown here.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <LockIcon className="h-3.5 w-3.5" />
            Roster metadata only
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Student</th>
                <th className="px-3 py-2.5 font-semibold">Programme</th>
                <th className="px-3 py-2.5 font-semibold">Assigned Faculty Mentor</th>
                <th className="px-3 py-2.5 font-semibold">Approved Leave Until</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roster.students.slice(0, 8).map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2.5 font-medium text-[#102A43]">{s.name}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{s.program}</td>
                  <td className="px-3 py-2.5">
                    <select
                      aria-label={`Mentor for ${s.name}`}
                      value={s.mentorId ?? ''}
                      onChange={(e) => assignMentor(s.id, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#2563EB] focus:outline-none"
                    >
                      {roster.mentors.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        aria-label={`Approved leave for ${s.name}`}
                        value={s.approvedLeaveUntil ? s.approvedLeaveUntil.slice(0, 10) : ''}
                        onChange={(e) => updateLeave(s.id, e.target.value ? `${e.target.value}T23:59:59.000Z` : '')}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs focus:border-[#2563EB] focus:outline-none"
                      />
                      {s.approvedLeaveUntil && (
                        <button
                          type="button"
                          onClick={() => updateLeave(s.id, '')}
                          className="text-xs text-slate-500 underline hover:text-[#102A43]"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Sensitive Access & Escalation Audit Log */}
      {logs.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-semibold text-[#102A43]">Safeguarding &amp; Assignment Audit Log</h2>
          <ul className="divide-y divide-slate-100 text-xs">
            {logs.slice(0, 10).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong className="text-[#102A43]">{l.action}</strong> · {l.detail}
                </span>
                <span className="text-slate-400">{dateTime(l.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
