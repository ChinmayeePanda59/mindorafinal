import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading } from '../components/ui.jsx';
import { PriorityBadge, StatusBadge, Tag, TrendBadge, WarningBadge } from '../components/Badges.jsx';
import { LockIcon } from '../components/Icons.jsx';
import { dateTime, moodEmoji, shortDate } from '../lib/format.js';

function trendKey(label) {
  if (label === 'Improving') return 'improving';
  if (label === 'Declining') return 'worsening';
  if (label === 'Building baseline') return 'insufficient';
  return 'stable';
}

export default function MentorStudentProfile() {
  const { studentId } = useParams();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    api
      .mentorStudentProfile(studentId, user.id)
      .then(setProfile)
      .catch((e) => setError(e.message));
  }, [studentId, user.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/mentor" className="text-sm font-medium text-[#2563EB] hover:underline">
          ← Back to Mentor Dashboard
        </Link>
        <Flash tone="error">{error}</Flash>
      </div>
    );
  }
  if (!profile) return <Loading />;

  const { student, summary, checkins, alerts, cases } = profile;

  return (
    <div className="space-y-6 animate-fade-up">
      <Link to="/mentor" className="inline-flex items-center text-sm font-medium text-[#2563EB] hover:underline">
        ← Back to Mentor Dashboard
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#102A43]">{student.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            ID: {student.id} · {student.program} · Assigned mentor: {student.mentorName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <WarningBadge level={summary.wellbeingLevel} label={summary.wellbeingLabel} />
          <TrendBadge status={trendKey(summary.wellbeingTrend)} />
          {student.approvedLeaveUntil && (
            <Tag className="bg-blue-50 text-[#2563EB] ring-blue-200">
              Approved leave until {shortDate(student.approvedLeaveUntil)}
            </Tag>
          )}
        </div>
      </div>

      <Card className="border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-[#102A43]">Baseline &amp; Wellbeing Summary</h2>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <LockIcon className="h-3.5 w-3.5" />
            Unconsented private reflections remain hidden
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-700">{summary.explanation?.plainSummary}</p>
        {summary.inactivity?.consecutiveInactiveDays > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            Days since last check-in: <strong>{summary.inactivity.consecutiveInactiveDays}</strong> (Schedule cadence: every {student.checkInCadenceDays} day(s))
          </p>
        )}
      </Card>

      {/* Alert History */}
      <Card className="space-y-3">
        <h2 className="font-semibold text-[#102A43]">Alert &amp; Intervention History ({alerts.length})</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-slate-500">No alerts recorded for this student.</p>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F6F8FB] p-3.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#102A43]">{a.title}</span>
                    <PriorityBadge priority={a.priority} />
                    <Tag>{a.status}</Tag>
                  </div>
                  <p className="text-xs text-slate-600">{a.reason}</p>
                  {a.outcome && <p className="text-xs text-teal-800">Outcome: {a.outcome.status}</p>}
                </div>
                <Link to={`/mentor/alerts/${a.id}`}>
                  <Button variant="secondary" className="text-xs">Manage Alert</Button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Permitted Check-in Timeline */}
      <Card className="space-y-3">
        <h2 className="font-semibold text-[#102A43]">Wellbeing Check-in Timeline ({checkins.length})</h2>
        {checkins.length === 0 ? (
          <p className="text-sm text-slate-500">No check-ins recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {[...checkins].reverse().map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="font-semibold text-[#102A43]">{moodEmoji(c.mood)} {c.mood}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    Stress {c.stress ?? '—'}/5 · Sleep {c.sleepQuality ?? '—'}/5 · Energy {c.energy ?? '—'}/5 · Motivation {c.motivation ?? '—'}/5
                  </span>
                  {c.noteShared && <p className="mt-1 text-xs text-slate-600">Consented note: “{c.noteShared}”</p>}
                </div>
                <span className="text-xs text-slate-400">{dateTime(c.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Previous Support Requests */}
      <Card className="space-y-3">
        <h2 className="font-semibold text-[#102A43]">Consent-Based Support Requests ({cases.length})</h2>
        {cases.length === 0 ? (
          <p className="text-sm text-slate-500">No support requests submitted.</p>
        ) : (
          <div className="space-y-2.5">
            {cases.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#102A43]">{c.category}</span>
                    <StatusBadge status={c.status} contactedAt={c.contactedAt} />
                  </div>
                  <p className="text-xs text-slate-500">{dateTime(c.createdAt)}</p>
                </div>
                <Link to={`/mentor/cases/${c.id}`}>
                  <Button variant="secondary" className="text-xs">Open Case</Button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
