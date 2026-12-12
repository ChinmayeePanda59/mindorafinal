import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth, homeFor } from '../lib/auth.jsx';
import { Logo } from '../components/Layout.jsx';
import { Flash } from '../components/ui.jsx';
import { ArrowRightIcon } from '../components/Icons.jsx';

const BLURB = {
  student: 'Check in daily, review your personal baseline, and request consented support.',
  mentor: 'Review consented alerts, record outreach, and track 48-hour follow-ups.',
  admin: 'Explore privacy-protected aggregate campus wellbeing patterns.',
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    api.demoUsers().then(setUsers).catch((e) => setMsg({ tone: 'error', text: e.message }));
  }, []);

  async function go(id) {
    const u = await login(id);
    navigate(homeFor(u));
  }
  async function reset() {
    await api.resetDemo();
    setMsg({ tone: 'success', text: 'Demo data reset to the starting scenario.' });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#102A43] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo light />
          <p className="mt-4 text-sm text-slate-300">
            Track 02 Prototype · Identifying early wellbeing changes and connecting timely human follow-up.
          </p>
        </div>

        <div className="space-y-3">
          {users.map((u) => (
            <button
              key={u.id}
              onClick={() => go(u.id)}
              className="group w-full rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-md transition hover:-translate-y-0.5 hover:border-[#2563EB] hover:shadow-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-semibold text-[#102A43]">{u.name}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
                  {u.role}
                  <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600">
                {u.program ?? u.title} · {BLURB[u.role]}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-3">
          <Flash tone={msg?.tone} onClose={() => setMsg(null)}>{msg?.text}</Flash>
          <p className="text-center text-xs text-slate-300">
            Fictional demo prototype for Track 02.{' '}
            <button onClick={reset} className="font-semibold text-teal-300 underline hover:text-white">
              Reset demo data
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
