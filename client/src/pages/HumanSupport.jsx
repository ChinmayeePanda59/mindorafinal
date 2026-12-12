import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, Loading, PageTitle } from '../components/ui.jsx';
import { LockIcon, UrgentIcon } from '../components/Icons.jsx';

export default function HumanSupport() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const source = params.get('source') === 'nudge' ? 'nudge' : 'self';

  const [meta, setMeta] = useState(null);
  const [ctx, setCtx] = useState(null);
  const [category, setCategory] = useState(state?.category || 'Academic');
  const [route, setRoute] = useState(null);
  const [share, setShare] = useState({
    moodTrend: true,
    indicators: true,
    warningExplanation: true,
    note: false,
    messageToSelf: false,
    plan: false,
  });
  const [prefs, setPrefs] = useState([]);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api.meta(), api.checkins(user.id, user.id), api.warning(user.id, user.id)]).then(([m, checkins, warning]) => {
      setMeta(m);
      setCtx({ latest: checkins.at(-1), warning });
    });
  }, [user.id]);

  useEffect(() => {
    api.routingPreview(user.id, category).then(setRoute);
    setAgreed(false);
  }, [user.id, category]);

  if (!meta || !ctx) return <Loading />;

  const { latest, warning } = ctx;
  const items = [
    {
      key: 'moodTrend',
      label: 'Mood trend summary',
      preview: warning.baselineLabel ? `Baseline “${warning.baselineLabel}”, recent “${warning.recentLabel}”` : latest ? `Latest: “${latest.mood}”` : null,
    },
    {
      key: 'indicators',
      label: 'Shifted wellbeing indicators',
      preview: warning.indicators?.length ? warning.indicators.map((i) => `${i.label} (${i.recentValue}/5 vs ${i.baselineValue}/5)`).join(' · ') : null,
    },
    {
      key: 'warningExplanation',
      label: 'Plain-language warning explanation',
      preview: warning.triggered && warning.explanation?.plainSummary ? warning.explanation.plainSummary : null,
    },
    { key: 'note', label: 'My latest personal check-in note (private unless ticked)', preview: latest?.note ? `“${latest.note}”` : null },
    { key: 'plan', label: 'My personal coping plan (private unless ticked)', preview: warning.plan ? `“${warning.plan}”` : null },
    { key: 'messageToSelf', label: 'My private message to future self (private unless ticked)', preview: warning.messageToSelf ? `“${warning.messageToSelf}”` : null },
  ].filter((i) => i.preview);

  const togglePref = (p) => setPrefs((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : [...xs, p]));

  async function submit() {
    setBusy(true);
    try {
      const shareFlags = Object.fromEntries(items.map((i) => [i.key, !!share[i.key]]));
      const created = await api.createCase({
        studentId: user.id,
        category,
        source: warning.triggered ? 'nudge' : source,
        consent: true,
        share: shareFlags,
        preferences: prefs,
      });
      navigate('/student/requests', {
        state: {
          flash: `Support request submitted to ${created.assigneeName ?? created.assignedLabel}. If unanswered within 48 hours, it escalates automatically.`,
        },
      });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <PageTitle
        title="Human Support"
        subtitle="Choose who to connect with and exactly what information is shared. Private notes stay hidden unless you tick them."
      />

      {/* Clearly visible Urgent Help action independent of AI */}
      <Card className="border-[#F28B82] bg-rose-50/50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F28B82]/30 text-rose-900">
              <UrgentIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#102A43]">Need urgent human help right now?</h2>
              <p className="text-xs text-slate-700">
                Urgent requests alert an on-call counsellor immediately and never depend on AI availability or the 48-hour escalation delay.
              </p>
            </div>
          </div>
          <Button variant="urgent" onClick={() => navigate('/student/help-now')}>
            Urgent Help Now
          </Button>
        </div>
      </Card>

      {/* Faculty Mentor vs Counsellor choices */}
      <Card className="space-y-4">
        <div>
          <p className="text-sm font-semibold text-[#102A43]">1. Choose who you would like to reach out to</p>
          <p className="text-xs text-slate-500">Pick Faculty Mentor, Campus Counsellor, or select another campus category below.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setCategory('Academic')}
            className={`rounded-2xl border p-4 text-left transition ${
              category === 'Academic'
                ? 'border-[#2563EB] bg-blue-50/70 ring-2 ring-blue-200'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">Faculty Mentor</p>
            <p className="mt-1 text-base font-semibold text-[#102A43]">Academic &amp; Workload Support</p>
            <p className="mt-1 text-xs text-slate-600">Routes directly to your assigned faculty mentor for study planning and coursework pacing.</p>
          </button>

          <button
            type="button"
            onClick={() => setCategory('Emotional')}
            className={`rounded-2xl border p-4 text-left transition ${
              category === 'Emotional'
                ? 'border-[#2563EB] bg-blue-50/70 ring-2 ring-blue-200'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[#14B8A6]">Campus Counsellor</p>
            <p className="mt-1 text-base font-semibold text-[#102A43]">Confidential Emotional Support</p>
            <p className="mt-1 text-xs text-slate-600">Routes to Campus Counselling. Confidential counsellor notes are never visible to faculty mentors.</p>
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 items-end">
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Support category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {meta.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {route && (
            <div className="rounded-xl bg-[#F6F8FB] px-4 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200">
              Assigned recipient: <strong className="text-[#102A43]">{route.assigneeName ?? route.assignedLabel}</strong>
            </div>
          )}
        </div>
      </Card>

      {/* Preferred contact method */}
      <Card className="space-y-3">
        <p className="text-sm font-semibold text-[#102A43]">2. Preferred contact method</p>
        <div className="flex flex-wrap gap-2">
          {meta.preferences.map((p) => (
            <button
              type="button"
              key={p}
              aria-pressed={prefs.includes(p)}
              onClick={() => togglePref(p)}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                prefs.includes(p)
                  ? 'border-[#2563EB] bg-blue-50 font-medium text-[#102A43]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </Card>

      {/* Granular Information Consent */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#102A43]">3. Select exactly which information may be shared</p>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <LockIcon className="h-3.5 w-3.5" />
            Unticked items remain private
          </span>
        </div>

        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.key}>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={!!share[i.key]}
                  onChange={(e) => setShare((s) => ({ ...s, [i.key]: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#2563EB]"
                />
                <span className="text-sm">
                  <span className="font-medium text-[#102A43]">{i.label}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{i.preview}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Card>

      {/* Consent confirmation */}
      <Card className="border-[#2563EB]/40 bg-blue-50/40">
        <label className="flex cursor-pointer gap-3">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#2563EB]"
          />
          <span className="text-sm text-slate-700">
            I consent to share only the selected items above with{' '}
            <strong className="text-[#102A43]">{route?.assigneeName ?? route?.assignedLabel}</strong>. My check-in history and unticked personal notes will stay private and are never used for marks or discipline.
          </span>
        </label>
      </Card>

      <Flash tone="error" onClose={() => setError(null)}>{error}</Flash>

      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => navigate('/student')}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={!agreed || busy} className="px-6">
          {busy ? 'Submitting…' : 'Submit Support Request'}
        </Button>
      </div>
    </div>
  );
}
