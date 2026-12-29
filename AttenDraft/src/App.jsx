import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AppShell, RequireAuth, RequireStaff } from './components/Layout.jsx';
import { Skeleton } from './components/ui.jsx';
import { useAuth } from './lib/auth.jsx';
import Login from './pages/Login.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import NotFound from './pages/NotFound.jsx';

const page = (p) => lazy(() => import(`./pages/${p}.jsx`));
const Dashboard = page('Dashboard'), Attendance = page('Attendance'), Leave = page('Leave'), Holidays = page('Holidays'), Payslips = page('Payslips'), Profile = page('Profile'),
  People = page('People'), Resignation = page('Resignation'), HelpDesk = page('HelpDesk'), Jobs = page('Jobs'), Ratings = page('Ratings'), Announcements = page('Announcements'), Guidance = page('Guidance');

const Fallback = () => (<div className="stack" style={{ padding: 28 }} aria-busy="true"><Skeleton w="30%" h={30} /><Skeleton h={110} r={14} /><Skeleton h={240} r={14} /></div>);
function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; }
// "/" is the Home page: the dashboard when signed in, otherwise the sign-in screen.
function Home() { const { session } = useAuth(); return <Navigate to={session ? '/dashboard' : '/login'} replace />; }

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/leave" element={<Leave />} />
            <Route path="/holidays" element={<Holidays />} />
            <Route path="/payslips" element={<Payslips />} />
            <Route path="/resignation" element={<Resignation />} />
            <Route path="/helpdesk" element={<HelpDesk />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/ratings" element={<Ratings />} />
            <Route path="/guidance" element={<Guidance />} />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/profile" element={<Profile />} />
            <Route element={<RequireStaff />}><Route path="/people" element={<People />} /></Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <SpeedInsights />
    </Suspense>
  );
}
