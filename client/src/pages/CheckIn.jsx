import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, Card, Flash, PageTitle } from '../components/ui.jsx';
import { WarningBadge } from '../components/Badges.jsx';
import { METRIC_FIELDS, MOODS, dateTime, moodEmoji } from '../lib/format.js';

export default function CheckIn() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [recentCheckins, setRecentCheckins] = useState([]);
  const [form, setForm] = useState({
    mood: null,
    stress: 3,
    sleepQuality: 3,
    energy: 3,
    motivation: 3,
    category: '',
    note: '',
    messageToSelf: '',
    plan: '',
  });
  const [showPrivate, setShowPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [savedResult, setSavedResult] = useState(null);

  const loadHistory = useCallback(async () => {
    const list = await api.checkins(user.id, user.id);
    setRecentCheckins([...list].reverse().slice(0, 6));
  }, [user.id]);

  useEffect(() => {
    api.meta().then((m) => setCategories(m.categories));
    loadHistory();
  }, [loadHistory]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!form.mood) return setError('Please select one of the mood options before saving.');
    setError(null);
    setSaving(true);
    try {
      const result = await api.addCheckin({ studentId: user.id, ...form });
      setSavedResult(result);
      setForm({
        mood: null,
        stress: 3,
        sleepQuality: 3,
        energy: 3,
        motivation: 3,
        category: '',
        note: '',
        messageToSelf: '',
        plan: '',
      });
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <PageTitle
        title="Daily Check-in"
        subtitle="Compare today's mood, stress, sleep, energy, and motivation against your own personal baseline."
      />

      {savedResult?.alerts?.safetyAlert && (
        <Card className="border-rose-400 bg-rose-50 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-rose-700">Immediate Human Support Triggered</p>
            <h2 className="mt-1 text-lg font-bold text-[#102A43]">
              You do not have to carry this alone. An on-call counsellor has been alerted immediately.
            </h2>
            <p className="mt-1.5 text-sm text-slate-700">
              Because your check-in mentioned safety concerns, Mindora activated immediate safeguarding outreach (P1 Urgent). It does not wait for the 48-hour queue.
            </p>
          </div>
          <div className="rounded-xl bg-white p-3.5 text-xs text-slate-700 ring-1 ring-rose-200 space-y-1">
            {savedResult.alerts.safetyContacts?.map((c) => (
              <p key={c.name}>
                <strong className={c.urgent ? 'text-rose-700' : 'text-[#102A43]'}>{c.name}:</strong> {c.detail}
              </p>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="urgent" onClick={() => navigate('/student/help-now')}>
              Open Urgent Help Contacts
            </Button>
            <Button variant="secondary" onClick={() => navigate('/student/requests')}>
              View Support Status
            </Button>
          </div>
        </Card>
      )}

      {savedResult && !savedResult.alerts?.safetyAlert && (
        <Card className="border-[#14B8A6] bg-teal-50/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#14B8A6]">Check-in saved</p>
              <h2 className="mt-1 text-lg font-semibold text-[#102A43]">
                {moodEmoji(savedResult.checkin.mood)} Recorded “{savedResult.checkin.mood}” (Stress {savedResult.checkin.stress}/5 · Sleep {savedResult.checkin.sleepQuality}/5)
              </h2>
            </div>
            <WarningBadge level={savedResult.warning.level} label={savedResult.warning.levelLabel} />
          </div>

          <p className="text-sm text-slate-700">
            {savedResult.warning.triggered
              ? `${savedResult.warning.explanation?.whatChanged} Your assigned faculty mentor has also received a privacy-safe early-warning alert (without your private written reflections).`
              : 'Your check-in has been added to your personal wellbeing history. No warning signal was triggered.'}
          </p>

          <div className="flex flex-wrap gap-2">
            {savedResult.warning.triggered && (
              <Button onClick={() => navigate('/student/early-warning')}>Open Early Warning Centre</Button>
            )}
            <Button variant={savedResult.warning.triggered ? 'secondary' : 'primary'} onClick={() => navigate('/student/trends')}>
              View Wellbeing Trends
            </Button>
            {savedResult.warning.triggered && (
              <Button variant="secondary" onClick={() => navigate('/student/next-steps')}>
                Suggested Next Steps
              </Button>
            )}
            <Button variant="ghost" onClick={() => navigate('/student')}>
              Back to Home
            </Button>
          </div>
        </Card>
      )}

      <form onSubmit={submit} className="space-y-5">
        <Card>
          <p className="mb-3 text-sm font-semibold text-[#102A43]">1. How are you feeling today?</p>
          <fieldset>
            <legend className="sr-only">Mood</legend>
            <div className="grid grid-cols-5 gap-2.5">
              {MOODS.map((m) => {
                const active = form.mood === m.name;
                return (
                  <button
                    type="button"
                    key={m.name}
                    aria-pressed={active}
                    onClick={() => set('mood')(m.name)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-4 text-xs transition sm:text-sm ${
                      active
                        ? 'border-[#2563EB] bg-blue-50 font-semibold text-[#102A43] ring-2 ring-blue-200'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-3xl sm:text-4xl" aria-hidden>{m.emoji}</span>
                    <span>{m.name}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-[#102A43]">2. Rate today's wellbeing indicators</p>
            <p className="text-xs text-slate-500">One low rating never triggers an alert on its own — Mindora looks only for sustained shifts.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {METRIC_FIELDS.map((field) => {
              const val = form[field.key];
              return (
                <div key={field.key} className="rounded-xl border border-slate-200 bg-[#F6F8FB] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#102A43]">{field.label}</span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#102A43] ring-1 ring-slate-200">
                      {field.labels[val - 1]}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-1.5" role="group" aria-label={field.label}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={val === n}
                        onClick={() => set(field.key)(n)}
                        className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${
                          val === n
                            ? 'bg-[#2563EB] text-white shadow-xs'
                            : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                    <span>{field.low}</span>
                    <span>{field.high}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-[#102A43]">3. Context &amp; optional note</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  aria-pressed={form.category === c}
                  onClick={() => set('category')(form.category === c ? '' : c)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                    form.category === c
                      ? 'border-[#2563EB] bg-blue-50 font-medium text-[#102A43]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-[#102A43]">Short personal note <span className="font-normal text-slate-400">(optional, stays private unless shared)</span></span>
            <textarea
              rows={2}
              value={form.note}
              onChange={(e) => set('note')(e.target.value)}
              placeholder="A few words about what is on your mind…"
              className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </Card>

        <Card>
          <button type="button" onClick={() => setShowPrivate((s) => !s)} className="flex w-full items-center justify-between text-left">
            <span>
              <span className="text-sm font-semibold text-[#102A43]">Message to future self &amp; personal plan</span>
              <span className="block text-xs text-slate-500">Private. Shown back to you if things feel heavier later.</span>
            </span>
            <span className="text-lg font-medium text-slate-400">{showPrivate ? '−' : '+'}</span>
          </button>
          {showPrivate && (
            <div className="mt-4 space-y-3">
              <textarea
                rows={2}
                value={form.messageToSelf}
                onChange={(e) => set('messageToSelf')(e.target.value)}
                placeholder="Reminder to myself during a tough week…"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <textarea
                rows={2}
                value={form.plan}
                onChange={(e) => set('plan')(e.target.value)}
                placeholder="One or two small steps that usually help me…"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          )}
        </Card>

        <Flash tone="error" onClose={() => setError(null)}>{error}</Flash>

        <div className="flex items-center justify-between">
          <Button type="button" variant="ghost" onClick={() => navigate('/student')}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="px-6">
            {saving ? 'Saving…' : 'Save Check-in'}
          </Button>
        </div>
      </form>

      {/* Persisted Check-ins History */}
      <Card>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#102A43]">Recent saved check-ins</h2>
          <span className="text-xs text-slate-500">Persisted to your private history</span>
        </div>
        {recentCheckins.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No check-ins saved yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {recentCheckins.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="font-semibold text-[#102A43]">
                    {moodEmoji(c.mood)} {c.mood}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Stress {c.stress ?? '—'}/5 · Sleep {c.sleepQuality ?? '—'}/5 · Energy {c.energy ?? '—'}/5 · Motivation {c.motivation ?? '—'}/5
                  </span>
                  {c.note && <p className="mt-1 text-xs text-slate-600">“{c.note}”</p>}
                </div>
                <span className="text-xs text-slate-400">{dateTime(c.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
