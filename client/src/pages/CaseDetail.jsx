import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading } from '../components/ui.jsx';
import { PriorityBadge, StatusBadge, Tag, WarningBadge } from '../components/Badges.jsx';
import InterventionTimeline from '../components/InterventionTimeline.jsx';
import { LockIcon } from '../components/Icons.jsx';
import { FEEDBACK_TEXT, dateTime, moodEmoji, shortDate, timeAgo } from '../lib/format.js';

const ACTIONS = [
  ['contact', 'Mark as contacted'],
  ['support-provided', 'Mark support provided'],
  ['schedule', 'Mark follow-up scheduled'],
  ['resolve', 'Resolve case'],
];

export default function CaseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [c, setCase] = useState(null);
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);

  const [interactionNote, setInteractionNote] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [caseStatus, setCaseStatus] = useState('');
  const [outcomeStatus, setOutcomeStatus] = useState('');
  const [outcomeNote, setOutcomeNote] = useState('');

  const load = useCallback(async () => {
    try {
      const loaded = await api.getCase(id, user.id);
      setCase(loaded);
      setFollowUpDate(loaded.followUpDate ?? '');
      setCaseStatus(loaded.status ?? 'assigned');
      setOutcomeStatus(loaded.outcome?.status ?? '');
      setOutcomeNote(loaded.outcome?.note ?? '');
    } catch (e) {
      setFlash({ tone: 'error', text: e.message });
    }
  }, [id, user.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(action, label) {
    setBusy(true);
    try {
      const updated = await api.caseAction(id, action, user.id, followUpDate ? { followUpDate } : {});
      setCase(updated);
      setCaseStatus(updated.status);
      const asks = action === 'schedule' || action === 'support-provided' || action === 'resolve';
      setFlash({
        tone: 'success',
        text: `${label}: recorded.${asks ? ' The student can now answer "Did this support help you?".' : ''}`,
      });
    } catch (e) {
      setFlash({ tone: 'error', text: e.message });
    }
    setBusy(false);
  }

  async function saveInteraction(e) {
    e.preventDefault();
    if (!interactionNote.trim() && !followUpDate) return;
    setBusy(true);
    try {
      const updated = await api.caseUpdate(id, {
        by: user.id,
        interactionNote: interactionNote.trim() || undefined,
        followUpDate: followUpDate || undefined,
      });
      setCase(updated);
      setInteractionNote('');
      setFlash({ tone: 'success', text: 'Follow-up interaction saved. Student feedback prompt activated.' });
    } catch (err) {
      setFlash({ tone: 'error', text: err.message });
    }
    setBusy(false);
  }

  async function saveStatusAndOutcome(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await api.caseUpdate(id, {
        by: user.id,
        caseStatus: caseStatus || undefined,
        outcomeStatus: outcomeStatus.trim() || undefined,
        outcomeNote: outcomeNote.trim() || undefined,
      });
      setCase(updated);
      setFlash({ tone: 'success', text: 'Case status and outcome updated.' });
    } catch (err) {
      setFlash({ tone: 'error', text: err.message });
    }
    setBusy(false);
  }

  if (!c) return flash ? <Flash tone="error">{flash.text}</Flash> : <Loading />;
  const s = c.sharedData ?? {};
  const indicators = s.indicators ?? [];
  const pendingHours = Math.max(0, Math.round((Date.now() - new Date(c.reopenedAt ?? c.createdAt).getTime()) / 3600000));

  return (
    <div className="space-y-6 animate-fade-up">
      <Link to="/mentor" className="inline-flex items-center text-sm font-medium text-[#2563EB] hover:underline">
        ← Back to Faculty Mentor Dashboard
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">{c.studentName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {c.category} · Received {dateTime(c.createdAt)} ({pendingHours}h elapsed)
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {c.alertLevel && <WarningBadge level={c.alertLevel} />}
          <PriorityBadge priority={c.priority} />
          <StatusBadge status={c.status} contactedAt={c.contactedAt} />
          {!c.respondedAt && c.status !== 'resolved' && (
            <Tag className="bg-[#F5B942]/25 text-amber-950 ring-[#F5B942]">
              {pendingHours >= 48 ? '48h+ overdue' : `${Math.max(0, 48 - pendingHours)}h before 48h escalation`}
            </Tag>
          )}
        </div>
      </div>

      {c.escalated && (
        <Flash tone="warning">
          No response within 48 hours: escalated automatically to <strong>{c.escalatedToName}</strong> {c.escalatedAt && `(${timeAgo(c.escalatedAt)})`}.
        </Flash>
      )}
      <Flash tone={flash?.tone} onClose={() => setFlash(null)}>{flash?.text}</Flash>

      {/* 6-Stage Intervention Timeline */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-[#102A43]">Follow-up &amp; Intervention Progress</h2>
          {c.followUpDate && <Tag className="bg-blue-50 text-[#2563EB] ring-blue-200">Follow-up scheduled: {c.followUpDate}</Tag>}
        </div>
        <InterventionTimeline stages={c.interventionTimeline} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Permitted Warning Reason & Summary */}
          <Card className="border-blue-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-[#102A43]">Permitted Warning Summary</h2>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <LockIcon className="h-3.5 w-3.5" />
                Only student-consented details shown
              </span>
            </div>

            {indicators.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {indicators.map((ind) => (
                  <div key={ind.key} className="rounded-xl border border-[#F5B942]/60 bg-amber-50/40 p-3 text-xs">
                    <p className="font-semibold text-[#102A43]">{ind.label}</p>
                    <p className="mt-0.5 text-slate-700">{ind.summary}</p>
                  </div>
                ))}
              </div>
            )}

            {s.warningExplanation && (
              <div className="rounded-xl bg-[#F6F8FB] p-3.5 text-sm text-slate-700">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reason for warning</p>
                <p className="mt-1">{s.warningExplanation}</p>
              </div>
            )}

            <div className="space-y-1.5 text-sm text-slate-800">
              {c.summary.text.split('\n').map((line, i) => <p key={i}>{line}</p>)}
            </div>

            {c.recommendedFollowUp && (
              <div className="rounded-xl border border-[#14B8A6]/40 bg-teal-50/40 p-3.5 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">Recommended mentor follow-up</p>
                <p className="mt-1 text-slate-800">{c.recommendedFollowUp}</p>
              </div>
            )}
          </Card>

          {/* Student-Consented Details */}
          <Card>
            <h2 className="font-semibold text-[#102A43]">Information approved by {c.studentName.split(' ')[0]}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {s.moodTrend && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Mood trend</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {(s.moodTrend.recentMoods ?? []).map((m, i) => (
                      <Tag key={i}>{moodEmoji(m.mood)} {m.mood} · {shortDate(m.at)}</Tag>
                    ))}
                    {!s.moodTrend.recentMoods && <span>{s.moodTrend.baselineLabel} → {s.moodTrend.recentLabel}</span>}
                  </dd>
                </div>
              )}
              {s.note && (<div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Shared note</dt><dd className="mt-1 text-slate-800">“{s.note}”</dd></div>)}
              {s.plan && (<div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Personal plan</dt><dd className="mt-1 text-slate-800">“{s.plan}”</dd></div>)}
              {s.messageToSelf && (<div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Message to self (shared by choice)</dt><dd className="mt-1 text-slate-800">“{s.messageToSelf}”</dd></div>)}
              {c.preferences?.length > 0 && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preferred contact method</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.preferences.map((p) => <Tag key={p} className="bg-blue-50 text-[#2563EB] ring-blue-200">{p}</Tag>)}
                  </dd>
                </div>
              )}
              {!Object.keys(s).length && !c.preferences?.length && <p className="text-slate-500">Only the support request itself was shared.</p>}
            </dl>
          </Card>

          {/* Record Mentorship Follow-up */}
          <Card className="space-y-4">
            <h2 className="font-semibold text-[#102A43]">Record follow-up interaction</h2>
            <form onSubmit={saveInteraction} className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Follow-up summary</span>
                <textarea
                  rows={2}
                  value={interactionNote}
                  onChange={(e) => setInteractionNote(e.target.value)}
                  placeholder="e.g., Spoke with Ananya, agreed on manageable lab schedule for this week."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <div className="flex flex-wrap items-end gap-3">
                <label className="block flex-1 min-w-[180px]">
                  <span className="text-xs font-medium text-slate-600">Follow-up date</span>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </label>
                <Button type="submit" disabled={busy || (!interactionNote.trim() && !followUpDate)}>
                  Save Follow-up
                </Button>
              </div>
            </form>

            {(c.interactions?.length ?? 0) > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Logged interactions</p>
                <ul className="mt-2 space-y-2">
                  {c.interactions.map((item, idx) => (
                    <li key={idx} className="rounded-xl bg-[#F6F8FB] p-3 text-sm">
                      <p className="text-[#102A43]">{item.note}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.byName} · {dateTime(item.at)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Actions, Status Update & History */}
        <div className="space-y-6">
          <Card>
            <h2 className="font-semibold text-[#102A43]">Quick actions</h2>
            <div className="mt-3 flex flex-col gap-2">
              {ACTIONS.map(([action, label]) => (
                <Button
                  key={action}
                  variant={action === 'resolve' ? 'teal' : 'secondary'}
                  className="justify-start"
                  disabled={busy || (c.status === 'resolved' && action !== 'resolve')}
                  onClick={() => act(action, label)}
                >
                  {label}
                </Button>
              ))}
            </div>
            {c.feedbackRequested && (
              <p className="mt-3 text-xs font-medium text-[#2563EB]">
                Waiting for student feedback (“Did this support help you?”).
              </p>
            )}
            {c.feedback && (
              <p className="mt-3 rounded-xl bg-[#F6F8FB] p-3 text-sm text-slate-700">
                Student answered: <strong className="text-[#102A43]">“{FEEDBACK_TEXT[c.feedback] ?? c.feedback}”</strong>
              </p>
            )}
          </Card>

          <Card>
            <h2 className="font-semibold text-[#102A43]">Update status or escalate</h2>
            <form onSubmit={saveStatusAndOutcome} className="mt-3 space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Status</span>
                <select
                  value={caseStatus}
                  onChange={(e) => setCaseStatus(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="assigned">Assigned / Active</option>
                  <option value="reopened">Reopened</option>
                  <option value="escalated">Escalate to Supervisor</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Outcome summary</span>
                <input
                  type="text"
                  value={outcomeStatus}
                  onChange={(e) => setOutcomeStatus(e.target.value)}
                  placeholder="e.g., Study plan agreed"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Outcome note</span>
                <textarea
                  rows={2}
                  value={outcomeNote}
                  onChange={(e) => setOutcomeNote(e.target.value)}
                  placeholder="Brief non-clinical outcome note"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </label>
              <Button type="submit" variant="navy" className="w-full" disabled={busy}>
                Save Status &amp; Outcome
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="font-semibold text-[#102A43]">Case timeline log</h2>
            <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4 text-sm">
              {[...c.history].reverse().map((h, i) => (
                <li key={i} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ${
                      h.type === 'escalated' ? 'bg-rose-500' : h.type === 'feedback' ? 'bg-[#14B8A6]' : 'bg-[#2563EB]'
                    }`}
                  />
                  <p className="text-[#102A43]">{h.text}</p>
                  <p className="text-xs text-slate-500">{dateTime(h.at)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
