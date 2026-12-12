import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth, homeFor } from './lib/auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import StudentHome from './pages/StudentHome.jsx';
import CheckIn from './pages/CheckIn.jsx';
import WellbeingTrendsPage from './pages/WellbeingTrendsPage.jsx';
import EarlyWarningCentre from './pages/EarlyWarningCentre.jsx';
import NextSteps from './pages/NextSteps.jsx';
import HumanSupport from './pages/HumanSupport.jsx';
import MyRequests from './pages/MyRequests.jsx';
import HelpNow from './pages/HelpNow.jsx';
import MentorCases from './pages/MentorCases.jsx';
import MentorStudentProfile from './pages/MentorStudentProfile.jsx';
import AlertDetail from './pages/AlertDetail.jsx';
import CaseDetail from './pages/CaseDetail.jsx';
import Admin from './pages/Admin.jsx';

function RequireRole({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to={homeFor(user)} replace /> : <Login />} />
      <Route element={<Layout />}>
        <Route path="/student" element={<RequireRole role="student"><StudentHome /></RequireRole>} />
        <Route path="/student/check-in" element={<RequireRole role="student"><CheckIn /></RequireRole>} />
        <Route path="/student/trends" element={<RequireRole role="student"><WellbeingTrendsPage /></RequireRole>} />
        <Route path="/student/early-warning" element={<RequireRole role="student"><EarlyWarningCentre /></RequireRole>} />
        <Route path="/student/next-steps" element={<RequireRole role="student"><NextSteps /></RequireRole>} />
        <Route path="/student/support" element={<RequireRole role="student"><HumanSupport /></RequireRole>} />
        <Route path="/student/requests" element={<RequireRole role="student"><MyRequests /></RequireRole>} />
        <Route path="/student/consent" element={<RequireRole role="student"><HumanSupport /></RequireRole>} />
        <Route path="/student/nudge" element={<RequireRole role="student"><EarlyWarningCentre /></RequireRole>} />
        <Route path="/student/help-now" element={<RequireRole role="student"><HelpNow /></RequireRole>} />
        <Route path="/mentor" element={<RequireRole role="mentor"><MentorCases /></RequireRole>} />
        <Route path="/mentor/students/:studentId" element={<RequireRole role="mentor"><MentorStudentProfile /></RequireRole>} />
        <Route path="/mentor/alerts/:id" element={<RequireRole role="mentor"><AlertDetail /></RequireRole>} />
        <Route path="/mentor/cases/:id" element={<RequireRole role="mentor"><CaseDetail /></RequireRole>} />
        <Route path="/admin" element={<RequireRole role="admin"><Admin /></RequireRole>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
