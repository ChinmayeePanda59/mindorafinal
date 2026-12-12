import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading, PageTitle } from '../components/ui.jsx';
import { PriorityBadge, StatusBadge, Tag } from '../components/Badges.jsx';
import InterventionTimeline from '../components/InterventionTimeline.jsx';
import { FEEDBACK_OPTIONS, FEEDBACK_TEXT, STATUS_TEXT, dateTime, timeAgo } from '../lib/format.js';

export default function MyRequests() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [cases, setCases] = useState(null);
  const [flash, setFlash] = useState(location.state?.flash ?? null);

  const load = useCallback(() => api.casesForStudent(user.id).then(setCases), [user.id]);
  useEffect(() => {
    load();
    if (location.state?.flash) navigate(location.pathname, { replace: true, state: null });
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  async function answer(c, feedback) {
    await api.caseFeedback(c.id, feedback);
    const messages = {
      helped: 'Thank you. Your positive outcome is recorded and the request is marked resolved.',
      somewhat: `Thanks for telling us. ${c.assigneeName ?? 'Your mentor'} will follow up further.`,
      'not-yet': 'Thanks for being honest. Your case remains open for follow-up, or you can request another support option.',
      'more-support': 'Your request has been reopened and prioritised in the queue.',
    };
    setFlash(messages[feedback] ?? 'Feedback recorded.');
    load();
  }

  if (!cases) return <Loading />;

  return (
    <div className="space-y-6 animate-fade-up">
      <PageTitle
        title="My Support Requests"
        subtitle="Track status updates from Submitted and Assigned to Contacted, Resolved, or Escalated."
      >
        <Button onClick={() => navigate('/student/support')}>New Support Request</Button>
      </PageTitle>

      <Flash onClose={() => setFlash(null)}>{flash}</Flash>

      {/* Status Legend */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <span className="font-semibold text-[#102A43]">Request lifecycle:</span>
        <StatusBadge status="open" />
        <span>→</span>
        <StatusBadge status="assigned" />
        <span>→</span>
        <StatusBadge status="assigned" contactedAt="1" />
        <span>→</span>
        <StatusBadge status="resolved" />
        <span className="text-slate-400">|</span>
        <StatusBadge status="escalated" />
      </div>

      {cases.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <p className="text-sm text-slate-600">You have not submitted any support requests yet.</p>
          <Button onClick={() => navigate('/student/support')}>Request Human Support</Button>
        </Card>
      ) : (
        <div className="space-y-5">
          {cases.map((c) => {
            const needsMore = c.feedback === 'not-yet' || c.feedback === 'more-support' || c.feedback === 'no';
            return (
              <Card key={c.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-[#102A43]">{c.category} Support</h2>
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} contactedAt={c.contactedAt} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      Assigned to <strong className="text-[#102A43]">{c.assigneeName ?? c.assignedLabel}</strong> · Submitted {dateTime(c.createdAt)} ({timeAgo(c.createdAt)})
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {c.followUpDate
                        ? `Follow-up scheduled for ${c.followUpDate}`
                        : c.contactedAt && c.status !== 'resolved'
                          ? 'Mentor has contacted you and is following up'
                          : STATUS_TEXT[c.status]}
                    </p>
                  </div>

                  {needsMore && (
                    <Button
                      variant="secondary"
                      className="text-xs"
                      onClick={() => navigate('/student/support', { state: { category: c.category === 'Academic' ? 'Emotional' : c.category } })}
                    >
                      Request Additional Support
                    </Button>
                  )}
                </div>

                {/* 6-Stage Intervention Timeline */}
                <InterventionTimeline stages={c.interventionTimeline} />

                {/* Pending Student Feedback Prompt */}
                {c.feedbackRequested && (
                  <div className="rounded-xl border border-[#2563EB]/40 bg-blue-50/50 p-4">
                    <p className="text-sm font-semibold text-[#102A43]">Did this support help you?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {FEEDBACK_OPTIONS.map((opt, idx) => (
                        <Button
                          key={opt.key}
                          variant={idx === 0 ? 'primary' : 'secondary'}
                          className="text-xs"
                          onClick={() => answer(c, opt.key)}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div>
                    {c.feedback && (
                      <span>
                        Your feedback: <strong className="text-[#102A43]">“{FEEDBACK_TEXT[c.feedback] ?? c.feedback}”</strong>
                      </span>
                    )}
                    {c.outcome && (
                      <span className="ml-3">
                        Outcome: <strong className="text-[#102A43]">{c.outcome.status}</strong>
                      </span>
                    )}
                  </div>
                  {c.escalated && (
                    <Tag className="bg-[#F28B82]/25 text-rose-900 ring-[#F28B82]">
                      Escalated to {c.escalatedToName ?? 'supervisor'} after 48h
                    </Tag>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
