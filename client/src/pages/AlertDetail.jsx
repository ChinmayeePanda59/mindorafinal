import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading } from '../components/ui.jsx';
import { PriorityBadge, Tag } from '../components/Badges.jsx';
import { LockIcon } from '../components/Icons.jsx';
import { dateTime } from '../lib/format.js';

export default function AlertDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [alert, setAlert] = useState(null);
  const [flash, setFlash] = useState(null);
  const [busy, setBusy] = useState(false);

  const [confidentialNote, setConfidentialNote] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [supportProvided, setSupportProvided] = useState('');
  const [outcome, setOutcome] = useState('');
  const [status, setStatus] = useState('');

  const load = useCallback(async () => {
    try {
      const a = await api.getAlert(id, user.id);
      setAlert(a);
      setFollowUpDate(a.followUpDate ?? '');
      setSupportProvided(a.supportProvided ?? '');
      setOutcome(a.outcome?.status ?? '');
      setStatus(a.status);
    } catch (e) {
      setFlash({ tone: 'error', text: e.message });
    }
  }, [id, user.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function patchAlert(payload, message) {
    setBusy(true);
    try {
      const updated = await api.updateAlert(id, { actorId: user.id, ...payload });
      setAlert(updated);
      setStatus(updated.status);
      setFlash({ tone: 'success', text: message });
    } catch (e) {
      setFlash({ tone: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function submitIntervention(e) {
    e.preventDefault();
    await patchAlert(
      {
        confidentialNote: confidentialNote.trim() || undefined,
        followUpDate: followUpDate || undefined,
        supportProvided: supportProvided.trim() || undefined,
        outcome: outcome.trim() || undefined,
        status: status || undefined,
      },
      'Intervention details saved and audit-logged.',
    );
    setConfidentialNote('');
  }

  if (!alert) return flash ? <Flash tone="error">{flash.text}</Flash> : <Loading />;
  const isSafety = alert.type === 'safety';

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/mentor" className="text-sm font-medium text-[#2563EB] hover:underline">
          ← Back to Mentor Dashboard
        </Link>
        <Link to={`/mentor/students/${alert.studentId}`} className="text-sm font-medium text-[#2563EB] hover:underline">
          Open {alert.studentName}'s profile →
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#102A43]">{alert.title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Student: <strong>{alert.studentName}</strong> ({alert.studentId}) · Generated {dateTime(alert.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PriorityBadge priority={alert.priority} />
          <Tag className={isSafety ? 'bg-[#F28B82]/30 text-rose-950 ring-[#F28B82]' : 'bg-blue-50 text-[#2563EB] ring-blue-200'}>
            {alert.type}
          </Tag>
          <Tag>{alert.status}</Tag>
        </div>
      </div>

      {isSafety && (
        <Flash tone="error">
          <strong>URGENT SAFETY PROTOCOL:</strong> This disclosure was escalated immediately to the Campus On-Call Counsellor &amp; Head of Student Support. Urgent safety alerts never wait for the 48-hour escalation timer and require direct human safeguarding review.
        </Flash>
      )}
      {alert.escalated && !isSafety && (
        <Flash tone="warning">
          Escalated automatically after 48 hours without mentor action to <strong>{alert.escalatedToName ?? 'Supervisor'}</strong>.
        </Flash>
      )}
      <Flash tone={flash?.tone} onClose={() => setFlash(null)}>{flash?.text}</Flash>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4">
            <h2 className="font-semibold text-[#102A43]">Alert Explanation &amp; Observations</h2>
            <p className="text-sm text-slate-700">{alert.reason}</p>

            {alert.observations?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Detected observations</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {alert.observations.map((obs, i) => (
                    <li key={i}>{obs}</li>
                  ))}
                </ul>
              </div>
            )}

            {alert.type === 'inactivity' && (
              <div className="grid gap-3 sm:grid-cols-3 rounded-xl bg-[#F6F8FB] p-3.5 text-xs">
                <div>
                  <span className="text-slate-500">Consecutive inactive days</span>
                  <p className="mt-0.5 text-base font-bold text-[#102A43]">{alert.consecutiveInactiveDays} days</p>
                </div>
                <div>
                  <span className="text-slate-500">Last check-in date</span>
                  <p className="mt-0.5 font-semibold text-[#102A43]">
                    {alert.lastCheckinAt ? dateTime(alert.lastCheckinAt) : 'None yet'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Last wellbeing status</span>
                  <p className="mt-0.5 font-semibold text-[#102A43]">{alert.lastWellbeingStatus ?? 'Normal'}</p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[#14B8A6]/40 bg-teal-50/40 p-3.5 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">Recommended next action</p>
              <p className="mt-1 text-slate-800">{alert.recommendedAction}</p>
            </div>
          </Card>

          {/* Intervention & Follow-up Form */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-[#102A43]">Record Mentor Intervention &amp; Confidential Notes</h2>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <LockIcon className="h-3.5 w-3.5" />
                Confidential notes are audit-logged &amp; restricted
              </span>
            </div>

            <form onSubmit={submitIntervention} className="space-y-4 text-sm">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Add confidential intervention note</span>
                <textarea
                  rows={2}
                  value={confidentialNote}
                  onChange={(e) => setConfidentialNote(e.target.value)}
                  placeholder="Confidential notes visible only to authorised staff..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">Schedule follow-up date</span>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">Alert status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="contacted">Contacted</option>
                    <option value="follow-up-scheduled">Follow-up scheduled</option>
                    <option value="escalated">Escalate</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Support provided</span>
                <input
                  type="text"
                  value={supportProvided}
                  onChange={(e) => setSupportProvided(e.target.value)}
                  placeholder="e.g., Adjusted lab deadline & referred to study skills clinic"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Intervention outcome</span>
                <input
                  type="text"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  placeholder="e.g., Student contacted, feeling supported, follow-up in 1 week"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </label>

              <Button type="submit" disabled={busy}>
                Save Intervention Record
              </Button>
            </form>

            {(alert.confidentialNotes?.length ?? 0) > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Confidential intervention notes</p>
                <ul className="mt-2 space-y-2">
                  {alert.confidentialNotes.map((n) => (
                    <li key={n.id} className="rounded-xl bg-[#F6F8FB] p-3 text-sm">
                      <p className="text-[#102A43]">{n.text}</p>
                      <p className="mt-1 text-xs text-slate-500">{n.byName} · {dateTime(n.at)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>

        {/* Quick Actions & Audit Log */}
        <div className="space-y-6">
          <Card className="space-y-2.5">
            <h2 className="font-semibold text-[#102A43]">Quick outreach actions</h2>
            <Button
              variant="secondary"
              className="w-full justify-start"
              disabled={busy || Boolean(alert.reviewedAt)}
              onClick={() => patchAlert({ markReviewed: true }, 'Alert marked as reviewed.')}
            >
              {alert.reviewedAt ? '✓ Reviewed' : 'Mark alert as reviewed'}
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => patchAlert({ contactAttempted: true }, 'Recorded contact attempted.')}
            >
              {alert.contactAttemptedAt ? '✓ Contact attempted (log again)' : 'Record contact attempted'}
            </Button>
            <Button
              variant="primary"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => patchAlert({ studentContacted: true }, 'Confirmed student was contacted.')}
            >
              {alert.studentContacted ? '✓ Student contacted' : 'Confirm student contacted'}
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => patchAlert({ studentContacted: false }, 'Recorded student not yet reached.')}
            >
              Student not reached yet
            </Button>
          </Card>

          <Card>
            <h2 className="font-semibold text-[#102A43]">Alert history</h2>
            <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4 text-xs">
              {[...(alert.history ?? [])].reverse().map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-[#2563EB]" />
                  <p className="text-[#102A43]">{h.text}</p>
                  <p className="text-slate-400">{dateTime(h.at)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
