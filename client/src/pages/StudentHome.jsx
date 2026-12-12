import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading } from '../components/ui.jsx';
import { StatusBadge, WarningBadge } from '../components/Badges.jsx';
import {
  ArrowRightIcon,
  CheckInIcon,
  LockIcon,
  NextStepsIcon,
  RequestsIcon,
  SupportIcon,
  TrendsIcon,
  UrgentIcon,
  WarningIcon,
} from '../components/Icons.jsx';
import { FEEDBACK_OPTIONS, isToday, moodEmoji, timeAgo } from '../lib/format.js';

export default function StudentHome() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [flash, setFlash] = useState(location.state?.flash ?? null);
  const [demoBusy, setDemoBusy] = useState(false);

  const load = useCallback(async () => {
    const [checkins, cases, warning] = await Promise.all([
      api.checkins(user.id, user.id),
      api.casesForStudent(user.id),
      api.warning(user.id, user.id),
    ]);
    setData({ checkins, cases, warning });
  }, [user.id]);

  useEffect(() => {
    load();
    if (location.state?.flash) navigate(location.pathname, { replace: true, state: null });
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  async function answer(c, feedback) {
    await api.caseFeedback(c.id, feedback);
    const messages = {
      helped: 'Thank you. Your positive outcome is recorded and the request is now resolved.',
      somewhat: `Thanks for sharing. ${c.assigneeName ?? 'Your mentor'} will keep this open for follow-up.`,
      'not-yet': `Thanks for letting us know. Your request stays open for follow-up, or you can request more support.`,
      'more-support': 'Your request has been reopened and prioritised for follow-up.',
    };
    setFlash(messages[feedback] ?? 'Feedback recorded.');
    load();
  }

  async function simulateSustainedChange() {
    setDemoBusy(true);
    try {
      await api.addCheckin({
        studentId: user.id,
        mood: 'Stressed',
        stress: 4,
        sleepQuality: 2,
        energy: 2,
        motivation: 2,
        category: 'Academic',
        note: 'Falling behind on upcoming labs and finding it hard to switch off at night.',
        daysAgo: 1,
      });
      await api.addCheckin({
        studentId: user.id,
        mood: 'Overwhelmed',
        stress: 5,
        sleepQuality: 1,
        energy: 2,
        motivation: 2,
        category: 'Academic',
        note: 'Two deadlines back-to-back and barely slept last night.',
      });
      setFlash('Demo scenario: added 2 check-ins showing rising stress and declining sleep. Open Early Warning Centre to inspect why the signal triggered.');
      await load();
    } finally {
      setDemoBusy(false);
    }
  }

  async function simulateRecoveryCheckin() {
    setDemoBusy(true);
    try {
      await api.addCheckin({
        studentId: user.id,
        mood: 'Okay',
        stress: 2,
        sleepQuality: 4,
        energy: 4,
        motivation: 4,
        category: 'Academic',
        note: 'Feeling calmer after speaking with my mentor and breaking deadlines into smaller blocks.',
      });
      setFlash('Demo scenario: logged a post-support check-in. Open My Wellbeing Trends to compare before and after support.');
      await load();
    } finally {
      setDemoBusy(false);
    }
  }

  if (!data) return <Loading />;
  const { checkins, cases, warning } = data;
  const latest = checkins.at(-1);
  const checkedInToday = checkins.some((c) => isToday(c.createdAt));
  const askingFeedback = cases.filter((c) => c.feedbackRequested);
  const activeCases = cases.filter((c) => c.status !== 'resolved');
  const pendingRecs = (warning.recommendations ?? []).filter((r) => r.status === 'pending').length;

  const compactPreview = warning.triggered
    ? warning.explanation?.whatChanged
    : warning.weeklySummary?.headline ?? 'Your recent check-ins are steady against your personal baseline.';

  const navCards = [
    {
      to: '/student/check-in',
      title: 'Daily Check-in',
      description: 'Log your mood, stress, sleep, energy, and motivation in under 30 seconds.',
      icon: CheckInIcon,
      accent: 'bg-blue-50 text-[#2563EB]',
      meta: checkedInToday ? `Today: ${moodEmoji(latest.mood)} ${latest.mood}` : 'Ready for today',
      action: checkedInToday ? 'Log another check-in' : 'Start check-in',
    },
    {
      to: '/student/trends',
      title: 'My Wellbeing Trends',
      description: 'Explore 5 separate charts with your personal baseline and 7 or 30-day changes.',
      icon: TrendsIcon,
      accent: 'bg-teal-50 text-[#14B8A6]',
      meta: `${checkins.length} check-in${checkins.length === 1 ? '' : 's'} logged`,
      action: 'View 5 trend charts',
    },
    {
      to: '/student/early-warning',
      title: 'Early Warning Centre',
      description: 'See what shifted against your own baseline, why a signal appeared, and its timeline.',
      icon: WarningIcon,
      accent:
        warning.level === 'attention'
          ? 'bg-rose-50 text-rose-700'
          : warning.level === 'emerging'
            ? 'bg-amber-50 text-amber-800'
            : 'bg-teal-50 text-teal-700',
      meta: warning.levelLabel,
      action: 'Open Warning Centre',
      highlight: warning.triggered,
    },
    {
      to: '/student/next-steps',
      title: 'Suggested Next Steps',
      description: 'Short, practical self-help actions tailored to your recent wellbeing pattern.',
      icon: NextStepsIcon,
      accent: 'bg-blue-50 text-[#2563EB]',
      meta: `${pendingRecs} active suggestion${pendingRecs === 1 ? '' : 's'}`,
      action: 'View next steps',
    },
    {
      to: '/student/support',
      title: 'Human Support',
      description: 'Connect with a faculty mentor or campus counsellor. You choose what is shared.',
      icon: SupportIcon,
      accent: 'bg-indigo-50 text-[#102A43]',
      meta: 'Consent-first routing',
      action: 'Request support',
    },
    {
      to: '/student/requests',
      title: 'My Support Requests',
      description: 'Track mentor follow-ups, scheduled dates, outcomes, and share your feedback.',
      icon: RequestsIcon,
      accent: 'bg-slate-100 text-[#102A43]',
      meta: activeCases.length ? `${activeCases.length} active request${activeCases.length === 1 ? '' : 's'}` : `${cases.length} total`,
      action: 'View request history',
    },
    {
      to: '/student/help-now',
      title: 'Urgent Help Now',
      description: 'Immediate on-call human support and campus contacts. Never waits on AI or 48h timers.',
      icon: UrgentIcon,
      accent: 'bg-[#F28B82]/25 text-rose-900',
      meta: 'Immediate P1 outreach',
      action: 'Get urgent help',
      urgent: true,
    },
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Welcoming Hero + Compact Status Summary */}
      <Card className="border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#102A43]">
              <span>MINDORA</span>
              <span className="text-slate-400">·</span>
              <span className="text-[#2563EB]">Notice. Connect. Ensure.</span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#102A43] sm:text-3xl">
              Welcome back, {user.name.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {user.program} · {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>

          <Button onClick={() => navigate('/student/check-in')} className="px-5 py-3 text-sm font-semibold">
            <CheckInIcon className="h-4.5 w-4.5" />
            {checkedInToday ? 'Log Daily Check-in' : 'Complete Daily Check-in'}
          </Button>
        </div>

        {/* Compact Wellbeing Status Summary */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F6F8FB] px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <WarningBadge level={warning.level} label={warning.levelLabel} />
            <p className="text-sm font-medium text-[#102A43]">{compactPreview}</p>
          </div>
          <Link
            to={warning.triggered ? '/student/early-warning' : '/student/trends'}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            {warning.triggered ? 'Inspect warning details' : 'View trends'}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Card>

      <Flash onClose={() => setFlash(null)}>{flash}</Flash>

      {/* Pending feedback prompt when mentor acted */}
      {askingFeedback.map((c) => {
        const last = c.history.findLast((h) => h.type === 'action');
        return (
          <Card key={c.id} className="border-[#2563EB]/40 bg-blue-50/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
                Follow-up from {c.assigneeName ?? c.assignedLabel} · {last?.text} {timeAgo(last?.at ?? c.updatedAt)}
              </p>
              <StatusBadge status={c.status} contactedAt={c.contactedAt} />
            </div>
            <p className="mt-1.5 text-lg font-semibold text-[#102A43]">Did this support help you?</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {FEEDBACK_OPTIONS.map((opt, idx) => (
                <Button key={opt.key} variant={idx === 0 ? 'primary' : 'secondary'} onClick={() => answer(c, opt.key)}>
                  {opt.label}
                </Button>
              ))}
            </div>
          </Card>
        );
      })}

      {/* Seven Large Navigation Cards */}
      <section aria-label="Wellbeing tools">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#102A43]">Your wellbeing workspace</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <LockIcon className="h-3.5 w-3.5" />
            Private to you unless you consent to share
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {navCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className={`group flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${
                  card.urgent
                    ? 'border-[#F28B82] hover:border-rose-400 sm:col-span-2 xl:col-span-3'
                    : card.highlight
                      ? 'border-[#F5B942] hover:border-amber-500'
                      : 'border-slate-200/90 hover:border-[#2563EB]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.accent}`}>
                      <Icon className="h-5.5 w-5.5" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {card.meta}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#102A43] group-hover:text-[#2563EB]">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{card.description}</p>
                </div>

                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB]">
                  <span>{card.action}</span>
                  <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Clearly Separated Prototype Demonstration Controls */}
      <Card className="border-dashed border-slate-300 bg-slate-50/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#102A43]">
              Demonstration Controls (Prototype Only)
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Separate from normal student check-ins: quickly populate sustained multi-day shifts or recovery entries during a live demo.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="text-xs" disabled={demoBusy} onClick={simulateSustainedChange}>
              {demoBusy ? 'Updating…' : 'Demo: Simulate sustained stress & poor sleep'}
            </Button>
            {cases.length > 0 && (
              <Button variant="secondary" className="text-xs" disabled={demoBusy} onClick={simulateRecoveryCheckin}>
                Demo: Log post-support check-in
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
