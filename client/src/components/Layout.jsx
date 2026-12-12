import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../lib/auth.jsx';
import HelpNowButton from './HelpNowButton.jsx';
import {
  AdminIcon,
  CheckInIcon,
  HomeIcon,
  NextStepsIcon,
  RequestsIcon,
  SupportIcon,
  TrendsIcon,
  WarningIcon,
} from './Icons.jsx';

const DEMO_ROLES = [
  { id: 'ananya', label: 'Ananya' },
  { id: 's-2', label: 'Rohan' },
  { id: 'mentor-rao', label: 'Dr. Rao' },
  { id: 'mentor-iyer', label: 'Prof. Iyer' },
  { id: 'admin', label: 'Admin' },
];

export function Logo({ light = false }) {
  return (
    <span className={`flex items-center gap-2.5 font-semibold tracking-tight ${light ? 'text-white' : 'text-[#102A43]'}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill={light ? '#2563EB' : '#102A43'} />
        <path d="M9.5 17.5c2 3.8 11 3.8 13 0" stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="12" cy="12" r="1.7" fill="#14B8A6" />
        <circle cx="20" cy="12" r="1.7" fill="#14B8A6" />
      </svg>
      <span className="leading-tight">
        <span className="block text-base font-bold tracking-tight">MINDORA</span>
        <span className={`block text-[11px] font-normal ${light ? 'text-teal-300' : 'text-slate-500'}`}>
          Notice. Connect. Ensure.
        </span>
      </span>
    </span>
  );
}

export default function Layout() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();

  async function switchTo(id) {
    const u = await login(id);
    navigate(homeFor(u));
  }

  const nav =
    user?.role === 'student'
      ? [
          { to: '/student', label: 'Home', icon: HomeIcon, end: true },
          { to: '/student/check-in', label: 'Daily Check-in', icon: CheckInIcon },
          { to: '/student/trends', label: 'Wellbeing Trends', icon: TrendsIcon },
          { to: '/student/early-warning', label: 'Early Warning Centre', icon: WarningIcon },
          { to: '/student/next-steps', label: 'Suggested Next Steps', icon: NextStepsIcon },
          { to: '/student/support', label: 'Human Support', icon: SupportIcon },
          { to: '/student/requests', label: 'My Support Requests', icon: RequestsIcon },
        ]
      : user?.role === 'mentor'
        ? [{ to: '/mentor', label: 'Mentor Dashboard', icon: SupportIcon, end: true }]
        : [{ to: '/admin', label: 'Institution Overview', icon: AdminIcon, end: true }];

  return (
    <div className="min-h-screen bg-[#F6F8FB] lg:flex">
      {/* Desktop Deep Navy Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto bg-[#102A43] text-white p-4">
        <div>
          <NavLink to={homeFor(user)} className="inline-block px-1">
            <Logo light />
          </NavLink>

          <nav className="mt-5 space-y-1" aria-label="Primary navigation">
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'text-slate-200 hover:bg-[#183857] hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {user?.role === 'student' && (
            <button
              onClick={() => navigate('/student/help-now')}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
            >
              <span className="h-2 w-2 rounded-full bg-white" aria-hidden />
              Urgent Help Now
            </button>
          )}
        </div>

        <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
          <div className="rounded-xl bg-[#183857] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Demo Account Switcher</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {DEMO_ROLES.map((r) => (
                <button
                  key={r.id}
                  onClick={() => switchTo(r.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    user?.id === r.id ? 'bg-white text-[#102A43] shadow-xs' : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-1 text-xs">
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{user?.name}</p>
              <p className="truncate text-slate-300 capitalize">{user?.role}</p>
            </div>
            <button onClick={logout} className="rounded-lg px-2.5 py-1.5 text-slate-200 hover:bg-[#183857] hover:text-white">
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Top Navy Header */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-white/10 bg-[#102A43] text-white lg:hidden">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <NavLink to={homeFor(user)}>
              <Logo light />
            </NavLink>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-[#183857] p-1">
                {DEMO_ROLES.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => switchTo(r.id)}
                    className={`rounded-md px-2 py-1 text-xs font-medium ${
                      user?.id === r.id ? 'bg-white text-[#102A43]' : 'text-slate-200'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <button onClick={logout} className="text-xs text-slate-200 hover:text-white px-2">
                Log out
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-white/10 px-4 py-2" aria-label="Mobile navigation">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    isActive ? 'bg-[#2563EB] text-white' : 'text-slate-200 hover:bg-[#183857]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 pb-24 sm:px-8 sm:py-9 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {user?.role === 'student' && <HelpNowButton />}
    </div>
  );
}
