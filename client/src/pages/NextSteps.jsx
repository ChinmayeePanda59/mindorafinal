import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading, PageTitle } from '../components/ui.jsx';
import { Tag, WarningBadge } from '../components/Badges.jsx';
import { SupportIcon } from '../components/Icons.jsx';

export default function NextSteps() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [warning, setWarning] = useState(null);
  const [flash, setFlash] = useState(null);

  const load = useCallback(() => api.warning(user.id, user.id).then(setWarning), [user.id]);
  useEffect(() => {
    load();
  }, [load]);

  async function respond(recId, status) {
    const updated = await api.respondRecommendation(user.id, recId, status);
    setWarning(updated);
    setFlash(status === 'accepted' ? 'Suggestion added to your active steps.' : 'Suggestion dismissed.');
  }

  if (!warning) return <Loading />;
  const recommendations = warning.recommendations ?? [];

  return (
    <div className="space-y-6 animate-fade-up">
      <PageTitle
        title="Suggested Next Steps"
        subtitle="Short, practical steps matched to your detected check-in pattern."
        badge={<WarningBadge level={warning.level} label={warning.levelLabel} />}
      >
        <Button onClick={() => navigate('/student/support')}>
          <SupportIcon className="h-4 w-4" />
          Request Human Support
        </Button>
      </PageTitle>

      <Flash onClose={() => setFlash(null)}>{flash}</Flash>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <span>
          Generated using transparent prototype rules from your own baseline — clearly labelled as demo guidance (no live AI service).
        </span>
        <Tag className="bg-blue-50 text-[#2563EB] ring-blue-200">Rule-based demo guidance</Tag>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {recommendations.map((rec) => {
          const isAccepted = rec.status === 'accepted';
          const isDismissed = rec.status === 'dismissed';
          const firstStep = rec.actionSteps?.[0] ?? rec.description;

          return (
            <Card
              key={rec.id}
              className={`flex flex-col justify-between space-y-4 ${
                isAccepted
                  ? 'border-[#14B8A6] bg-teal-50/30'
                  : isDismissed
                    ? 'border-slate-200 bg-slate-50 opacity-65'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Tag className="bg-blue-50 text-[#2563EB] ring-blue-200">{rec.category}</Tag>
                  {isAccepted && <Tag className="bg-teal-100 text-teal-900 ring-teal-200">✓ Accepted</Tag>}
                  {isDismissed && <Tag className="bg-slate-200 text-slate-600 ring-slate-300">Dismissed</Tag>}
                </div>

                <h2 className="text-lg font-semibold text-[#102A43]">{rec.title}</h2>

                <div className="space-y-2 text-sm">
                  <div className="rounded-xl bg-[#F6F8FB] p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">What was noticed</p>
                    <p className="mt-0.5 text-slate-700">{rec.triggerReason}</p>
                  </div>
                  <div className="rounded-xl bg-blue-50/60 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">Practical next step</p>
                    <p className="mt-0.5 font-medium text-[#102A43]">{firstStep}</p>
                  </div>
                  <p className="text-xs text-slate-600">
                    <strong className="text-[#102A43]">Why this is relevant:</strong> {rec.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                {!isAccepted && (
                  <Button className="px-3.5 py-2 text-xs" onClick={() => respond(rec.id, 'accepted')}>
                    Accept
                  </Button>
                )}
                {!isDismissed && (
                  <Button variant="secondary" className="px-3.5 py-2 text-xs" onClick={() => respond(rec.id, 'dismissed')}>
                    Dismiss
                  </Button>
                )}
                {(isAccepted || isDismissed) && (
                  <button
                    type="button"
                    onClick={() => respond(rec.id, 'pending')}
                    className="px-2 text-xs text-slate-500 underline hover:text-[#102A43]"
                  >
                    Undo
                  </button>
                )}
                {rec.suggestsHumanSupport && (
                  <Button
                    variant="teal"
                    className="ml-auto px-3.5 py-2 text-xs"
                    disabled={!!warning.activeCaseId}
                    onClick={() => navigate('/student/support', { state: { category: rec.recommendedCategory || 'Academic' } })}
                  >
                    {warning.activeCaseId ? 'Request already open' : 'Connect with person'}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Clear Option to Request Human Support */}
      <Card className="flex flex-wrap items-center justify-between gap-4 border-[#102A43]/15 bg-white">
        <div>
          <h3 className="text-base font-semibold text-[#102A43]">Prefer to talk to someone directly?</h3>
          <p className="mt-0.5 text-sm text-slate-600">
            Self-guided tips are optional. You can connect with your faculty mentor or a campus counsellor anytime with full control over what is shared.
          </p>
        </div>
        <Button onClick={() => navigate('/student/support')}>Request Human Support</Button>
      </Card>
    </div>
  );
}
