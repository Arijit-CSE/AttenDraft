import { BellRing, CalendarCheck, CalendarDays, Headset, UserCheck, UserX, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtNum, leaveLabel, timeAgo, todayStr } from '../lib/format.js';
import { Badge, Button, DataState, Empty, ErrorState, Skeleton, SkeletonRows, StatCard } from '../components/ui.jsx';
import PunchCard from '../components/PunchCard.jsx';

const Card = ({ title, to, link, children }) => (<section className="card"><div className="card-head"><h3>{title}</h3>{to && <Button to={to} variant="secondary" size="sm">{link || 'View all'}</Button>}</div>{children}</section>);

function Balances() {
  const res = useFetch(() => api.get('/api/leaves/balances'));
  return (
    <Card title="Leave balance" to="/leave" link="Apply">
      <div className="card-pad stack">
        <DataState res={res} skeleton={<><Skeleton h={34} /><Skeleton h={34} /><Skeleton h={34} /></>} isEmpty={() => false}>
          {(d) => d.filter((b) => b.eligible).slice(0, 4).map((b) => (
            <div key={b.leaveType} className="stack sm"><div className="row between small"><b>{leaveLabel(b.leaveType)}</b><span><b>{fmtNum(b.available)}</b> <span className="muted">of {fmtNum(b.entitlement)} left</span></span></div>
              <div className="progress"><i style={{ width: `${b.entitlement ? Math.min(100, ((b.used + b.pending) / b.entitlement) * 100) : 0}%` }} /></div></div>))}
        </DataState>
      </div>
    </Card>
  );
}
function Upcoming() {
  const y = new Date().getFullYear(); const res = useFetch(() => api.get(`/api/holidays?year=${y}`));
  return (
    <Card title="Upcoming holidays" to="/holidays">
      <DataState res={res} rows={3} isEmpty={(d) => !d.holidays.some((h) => h.date >= todayStr())} empty={<Empty icon={CalendarDays} title="No more holidays this year" />}>
        {(d) => <div className="list">{d.holidays.filter((h) => h.date >= todayStr()).slice(0, 4).map((h) => (<div className="list-item" key={h.id}><div className="badge peach" style={{ minWidth: 58, justifyContent: 'center' }}>{fmtDate(h.date, { day: 'numeric', month: 'short' })}</div><div className="grow"><b>{h.name}</b><div className="small muted">{h.dayOfWeek}</div></div><Badge>{h.isNational ? 'National' : h.stateName}</Badge></div>))}</div>}
      </DataState>
    </Card>
  );
}
function News() {
  const res = useFetch(() => api.get('/api/notifications'));
  return (
    <Card title="Announcements" to="/announcements">
      <DataState res={res} rows={3} empty={<Empty icon={BellRing} title="Nothing new" text="Company announcements will appear here." />}>
        {(d) => <div className="list">{d.slice(0, 4).map((n) => (<div className="list-item" key={n.id}><div className="grow"><b>{n.title}</b><div className="small muted truncate">{n.message}</div></div><span className="small muted">{timeAgo(n.createdAt)}</span></div>))}</div>}
      </DataState>
    </Card>
  );
}
function Approvals() {
  const { isManager, isStaff } = useAuth();
  const res = useFetch(async () => {
    const g = (p) => api.get(p).catch(() => []);
    const [lm, lh, rm] = await Promise.all([isManager ? g('/api/leaves/manager-queue') : [], isStaff ? g('/api/leaves?status=PendingHr') : [], isManager ? g('/api/resignations/manager-queue') : []]);
    return { mgrLeave: lm.filter((x) => x.managerButtonsVisible).length, hrLeave: lh.filter((x) => x.hrButtonsEnabled).length, resign: rm.filter((x) => x.canManagerAct).length };
  });
  if (!isManager && !isStaff) return null;
  return (
    <div className="grid c3">
      {res.loading ? <><Skeleton h={90} r={14} /><Skeleton h={90} r={14} /></> : res.error ? null : (<>
        {isManager && <StatCard icon={CalendarCheck} label="Team leave to review" value={res.data.mgrLeave} sub={<Button to="/leave?tab=team" variant="secondary" size="sm">Review leave requests</Button>} />}
        {isManager && <StatCard icon={Users} label="Team resignations to review" value={res.data.resign} sub={<Button to="/resignation?tab=team" variant="secondary" size="sm">Review resignation requests</Button>} />}
        {isStaff && <StatCard icon={CalendarCheck} label="Leave awaiting HR decision" value={res.data.hrLeave} sub={<Button to="/leave?tab=all" variant="secondary" size="sm">Open requests</Button>} />}</>)}
    </div>
  );
}
function StaffGlance() {
  const roster = useFetch(() => api.get('/api/attendance/all')); const sum = useFetch(() => api.get('/api/helpdesk/summary'));
  const c = (s) => (roster.data || []).filter((r) => r.status === s).length;
  return (
    <div className="grid c4">
      {roster.loading ? <><Skeleton h={90} r={14} /><Skeleton h={90} r={14} /></> : roster.error ? null : (<><StatCard icon={UserCheck} label="In today" value={c('Present') + c('Working')} sub={`of ${roster.data.length} active`} /><StatCard icon={UserX} label="Absent today" value={c('Absent')} /></>)}
      {sum.loading ? <><Skeleton h={90} r={14} /><Skeleton h={90} r={14} /></> : sum.error ? null : (<><StatCard icon={Headset} label="Active tickets" value={sum.data.active} sub={<Button to="/helpdesk" variant="secondary" size="sm">Open helpdesk</Button>} /><StatCard icon={Headset} label="SLA breached" value={sum.data.breached} sub={`${sum.data.closed} closed`} /></>)}
    </div>
  );
}

export default function Dashboard() {
  useTitle('Dashboard'); const { user, isStaff } = useAuth(); const h = new Date().getHours(); const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <div className="stack lg">
      <div className="page-head" style={{ marginBottom: 0 }}><div><h1>{hello}, {user?.fullName?.split(' ')[0]}</h1><p>{fmtDate(todayStr(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div></div>
      <PunchCard />
      <Approvals />
      {isStaff && <StaffGlance />}
      <div className="grid c2" style={{ alignItems: 'start' }}><Balances /><Upcoming /></div>
      <News />
    </div>
  );
}
