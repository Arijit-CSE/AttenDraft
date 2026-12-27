import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { BellRing, BookOpen, Briefcase, CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, Headset, LayoutDashboard, LifeBuoy, LogOut, Menu, Star, UserRound, Users, Wallet, X, DoorOpen, KeyRound } from 'lucide-react';
import Logo from './Logo.jsx';
import ChangePassword from './ChangePassword.jsx';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { READ_STATE_EVENT, unreadCount } from '../lib/readState.js';
import { designationLabel } from '../lib/format.js';
import { Avatar, Button, useToast } from './ui.jsx';

export function RequireAuth() {
  const { session } = useAuth(); const loc = useLocation();
  return session ? <Outlet /> : <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
}
export function RequireStaff() { const { isStaff } = useAuth(); return isStaff ? <Outlet /> : <Navigate to="/dashboard" replace />; }

// Counts shown as badges: pending approvals and announcements visible to the signed-in person.
function usePending() {
  const { user, isManager, isStaff } = useAuth(); const { pathname } = useLocation(); const [revision, setRevision] = useState(0); const [c, setC] = useState({ leave: 0, resign: 0, announcements: 0, payslips: 0, helpdesk: 0, ratings: 0 });
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener(READ_STATE_EVENT, refresh);
    return () => window.removeEventListener(READ_STATE_EVENT, refresh);
  }, []);
  useEffect(() => {
    let dead = false;
    (async () => {
      const get = (p) => api.get(p).catch(() => []);
      const currentYear = new Date().getFullYear();
      const [lm, lh, rm, rh, announcements, payslips, helpdesk, ratings] = await Promise.all([
        isManager ? get('/api/leaves/manager-queue') : [], isStaff ? get('/api/leaves?status=PendingHr') : [],
        isManager ? get('/api/resignations/manager-queue') : [], isStaff ? get('/api/resignations') : [],
        get('/api/notifications'),
        get(`/api/payroll/my?year=${currentYear}`),
        get(isStaff ? '/api/helpdesk' : '/api/helpdesk/my'),
        get('/api/ratings/my'),
      ]);
      if (dead) return;
      setC({
        leave: lm.filter((x) => x.managerButtonsVisible).length + lh.filter((x) => x.hrButtonsEnabled).length,
        resign: rm.filter((x) => x.canManagerAct).length + rh.filter((x) => x.canHrAct || x.canAdminAct).length,
        announcements: unreadCount(user?.id, 'announcements', announcements),
        payslips: unreadCount(user?.id, 'payslips', payslips),
        helpdesk: unreadCount(user?.id, 'helpdesk', helpdesk),
        ratings: unreadCount(user?.id, 'ratings', ratings),
      });
    })();
    return () => { dead = true; };
  }, [pathname, revision, user?.id, isManager, isStaff]);
  return c;
}

export function AppShell() {
  const { user, logout, isStaff, isAdmin, isManager } = useAuth(); const [open, setOpen] = useState(false); const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar-collapsed') === 'true'); const loc = useLocation(); const toast = useToast(); const pend = usePending();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => localStorage.setItem('sidebar-collapsed', String(collapsed)), [collapsed]);
  if (user?.mustChangePassword) return <ForcePassword />;
  const item = (to, Icon, text, dot) => (<NavLink to={to} key={to} title={collapsed ? text : undefined}><Icon size={19} /><span className="nav-text">{text}</span>{dot > 0 && <span className="dot" aria-label={`${dot} waiting`}>{dot}</span>}</NavLink>);
  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <header className="topbar"><Logo theme="dark" size={34} /><button className="btn btn-ghost btn-icon" style={{ color: '#fff' }} aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button></header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`} aria-label="Main navigation">
        <div className="sidebar-head"><Logo theme="dark" size={38} /><button className="btn btn-ghost btn-icon desktop-toggle" style={{ color: '#fff' }} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed((value) => !value)}>{collapsed ? <ChevronRight /> : <ChevronLeft />}</button>{open && <button className="btn btn-ghost btn-icon mobile-close" style={{ color: '#fff' }} aria-label="Close menu" onClick={() => setOpen(false)}><X /></button>}</div>
        <nav className="nav">
          <div className="nav-label">My work</div>
          {item('/dashboard', LayoutDashboard, 'Dashboard')}{item('/attendance', Clock, 'Attendance')}{item('/leave', CalendarCheck, 'Leave', pend.leave)}{item('/payslips', Wallet, 'Payslips', pend.payslips)}
          <div className="nav-label">Company</div>
          {item('/holidays', CalendarDays, 'Holidays')}{item('/guidance', BookOpen, 'Guidance centre')}{item('/announcements', BellRing, 'Announcements', pend.announcements)}{item('/jobs', Briefcase, 'Internal jobs')}
          <div className="nav-label">Support & growth</div>
          {item('/helpdesk', Headset, 'HR help desk', pend.helpdesk)}{item('/ratings', Star, 'Ratings', pend.ratings)}{!isAdmin && item('/resignation', DoorOpen, 'Resignation', pend.resign)}{isAdmin && item('/resignation', DoorOpen, 'Resignations', pend.resign)}
          {isStaff && <><div className="nav-label">Administration</div>{item('/people', Users, 'People')}</>}
          <div className="nav-label">Account</div>
          {item('/profile', UserRound, 'My profile')}
        </nav>
        <div className="foot">
          <div className="me-chip"><Avatar name={user?.fullName} /><div style={{ minWidth: 0 }}><div className="truncate" style={{ fontWeight: 700 }}>{user?.fullName}</div><small className="truncate" style={{ display: 'block' }}>{isAdmin ? 'Admin' : user?.role === 'HR' ? 'HR' : designationLabel(user?.designation)}{isManager && !isAdmin ? ' · Manager' : ''}</small></div></div>
          <button className="btn btn-ghost" style={{ color: '#fff', justifyContent: 'flex-start' }} onClick={() => { logout(); toast.success('You have been signed out.'); }}><LogOut size={18} />Sign out</button>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}

// First login: the API records MustChangePassword; when the client is told about it, block the app until it is changed.
function ForcePassword() {
  const { patchUser, logout } = useAuth();
  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card card-pad stack" style={{ maxWidth: 440, width: '100%' }}>
        <Logo size={36} /><div><h2>Set your own password</h2><p className="muted" style={{ marginTop: 6 }}>You signed in with a temporary password. Choose a new one to continue.</p></div>
        <ChangePassword submitLabel="Save and continue" onDone={() => patchUser({ mustChangePassword: false })} />
        <Button variant="ghost" icon={LogOut} onClick={logout}>Sign out</Button>
      </div>
    </div>
  );
}
