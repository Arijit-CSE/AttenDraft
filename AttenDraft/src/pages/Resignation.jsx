import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, ChevronLeft, ChevronRight, DoorOpen, Play, Send } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtDateTime, MONTHS } from '../lib/format.js';
import { Alert, ApprovalSteps, Badge, Button, DataState, Empty, IconButton, Modal, PageHead, SkeletonTable, StatusBadge, Tabs, Textarea, useConfirm, useToast } from '../components/ui.jsx';
import Decision from '../components/Decision.jsx';

const act = (who, at, remarks) => [who, at && fmtDateTime(at), remarks && `"${remarks}"`].filter(Boolean).join(' · ');
export function resSteps(r) {
  const s = r.status; const steps = [{ label: 'Resignation submitted', state: 'done', sub: fmtDateTime(r.appliedAt) }];
  const dec = (pending, rejected) => (s === pending ? 'now' : s === rejected ? 'bad' : ['Approved', 'Completed'].includes(s) ? 'done' : 'wait');
  if (r.category === 'Employee' && r.managerId != null) steps.push({ label: `Manager: ${r.managerName}`, state: s === 'PendingManager' ? 'now' : s === 'RejectedByManager' ? 'bad' : s === 'Withdrawn' && !r.managerActionAt ? 'wait' : 'done', sub: act('', r.managerActionAt, r.managerRemarks) });
  if (r.category !== 'HR') steps.push({ label: 'HR', state: dec('PendingHr', 'RejectedByHr'), sub: act(r.hrName, r.hrActionAt, r.hrRemarks) });
  else steps.push({ label: 'Admin', state: dec('PendingAdmin', 'RejectedByAdmin'), sub: act(r.adminName, r.adminActionAt, r.adminRemarks) });
  if (s === 'Withdrawn') steps.push({ label: 'Withdrawn by applicant', state: 'bad' });
  else steps.push({ label: `Notice period (${r.noticeDays} days)`, state: s === 'Completed' ? 'done' : s === 'Approved' ? 'now' : 'wait', sub: r.lastWorkingDate ? `${fmtDate(r.noticeStartDate)} to ${fmtDate(r.lastWorkingDate)}${s === 'Approved' && r.daysRemaining != null ? ` · ${r.daysRemaining} days left` : ''}` : '' });
  return steps;
}

function Detail({ r, onClose, onChanged }) {
  const toast = useToast(); const confirm = useConfirm(); const [busy, setBusy] = useState(false);
  const decide = (path) => async (approve, remarks) => { await api.post(`/api/resignations/${r.id}/${path}`, { approve, remarks: remarks || null }); onChanged(); onClose(); };
  const withdraw = async () => { if (!(await confirm({ title: 'Withdraw your resignation?', message: 'You can only withdraw while it is still pending.', confirmText: 'Withdraw', cancelText: 'Keep it', danger: true }))) return; setBusy(true); try { await api.post(`/api/resignations/${r.id}/withdraw`); toast.success('Resignation withdrawn.'); onChanged(); onClose(); } catch (x) { toast.error(x.message); } finally { setBusy(false); } };
  return (
    <Modal title={r.employeeName} desc={`${r.designation} · ${r.department}${r.employeeCode ? ` · ${r.employeeCode}` : ''}`} onClose={onClose} footer={<>{r.canWithdraw && <Button variant="danger-ghost" loading={busy} onClick={withdraw}>Withdraw</Button>}<Button variant="secondary" onClick={onClose}>Close</Button></>}>
      <div className="stack"><div className="row wrap between"><StatusBadge status={r.status} /><Badge>{r.category} · {r.noticeDays}-day notice</Badge></div>
        <dl className="kv"><dt>Remarks</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{r.remarks}</dd><dt>Pending with</dt><dd>{r.pendingWith || '-'}</dd></dl>
        <h4>Approval progress</h4><ApprovalSteps steps={resSteps(r)} />
        {r.canManagerAct && <Decision subject="this resignation" onDecide={decide('manager-decision')} />}
        {r.canHrAct && <Decision subject="this resignation" onDecide={decide('hr-decision')} />}
        {r.canAdminAct && <Decision subject="this HR resignation" onDecide={decide('admin-decision')} />}</div>
    </Modal>
  );
}

function List({ res, onOpen, empty, cols = 'all' }) {
  return (
    <DataState res={res} skeleton={<SkeletonTable cols={5} />} empty={<Empty icon={DoorOpen} title="Nothing here" text={empty} />}>
      {(d) => (<div className="table-wrap"><table className="table"><thead><tr><th>Employee</th><th className="hide-sm">Category</th><th>Status</th><th className="hide-sm">Last working day</th><th /></tr></thead>
        <tbody>{d.map((r) => (<tr key={r.id} className="click" tabIndex={0} onClick={() => onOpen(r)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r)}><td><b>{r.employeeName}</b><div className="small muted">{r.designation}</div></td><td className="hide-sm">{r.category}</td><td><StatusBadge status={r.status} /></td><td className="hide-sm">{r.lastWorkingDate ? fmtDate(r.lastWorkingDate) : '-'}</td>
          <td className="num">{(r.canManagerAct || r.canHrAct || r.canAdminAct) && <Badge tone="peach">Needs your decision</Badge>}</td></tr>))}</tbody></table></div>)}
    </DataState>
  );
}

function Mine({ onOpen }) {
  const { user } = useAuth(); const toast = useToast(); const confirm = useConfirm(); const res = useFetch(() => api.get('/api/resignations/my')); const [remarks, setRemarks] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const cat = user.role === 'HR' ? 'HR' : user.designation === 'Manager' ? 'Manager' : 'Employee'; const days = cat === 'Manager' ? 60 : 30;
  const chain = cat === 'HR' ? 'Admin' : cat === 'Manager' ? 'HR' : user.managerId ? 'your manager, then HR' : 'HR';
  const active = (res.data || []).find((r) => ['PendingManager', 'PendingHr', 'PendingAdmin', 'Approved'].includes(r.status)); const past = (res.data || []).filter((r) => r !== active);
  const submit = async () => {
    const t = remarks.trim(); if (!t) return setErr('Please tell us why you are resigning.'); if (t.length > 1000) return setErr('Keep it under 1000 characters.');
    if (!(await confirm({ title: 'Submit your resignation?', message: `Your ${days}-day notice period starts when the final approval is given. It goes to ${chain}.`, confirmText: 'Submit resignation', danger: true }))) return;
    setBusy(true); try { await api.post('/api/resignations', { remarks: t }); toast.success('Resignation submitted.'); setRemarks(''); res.reload({ silent: true }); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="stack lg">
      <DataState res={res} skeleton={<SkeletonTable cols={3} rows={3} />} isEmpty={() => false}>
        {() => active ? (
          <section className="card card-pad stack"><div className="row wrap between"><h3>Your current resignation</h3><StatusBadge status={active.status} /></div><ApprovalSteps steps={resSteps(active)} />
            <div className="row wrap"><Button variant="secondary" onClick={() => onOpen(active)}>View details</Button></div></section>
        ) : (
          <section className="card card-pad stack"><div><h3>Submit resignation</h3><p className="muted small" style={{ marginTop: 4 }}>Notice period <b>{days} days</b>. Approval chain: <b>{chain}</b>.</p></div>
            <Alert tone="peach" icon={DoorOpen}>This is a formal request. Only one active resignation is allowed, and it can be withdrawn only while pending.</Alert>
            <Textarea label="Reason / remarks" required value={remarks} onChange={(e) => { setRemarks(e.target.value); setErr(''); }} error={err} maxLength={1000} />
            <div><Button icon={Send} variant="danger" loading={busy} onClick={submit}>Submit resignation</Button></div></section>)}
      </DataState>
      {past.length > 0 && <section className="card"><div className="card-head"><h3>History</h3></div><div className="list">{past.map((r) => (<button key={r.id} className="list-item" onClick={() => onOpen(r)}><div className="grow"><b>{fmtDate(r.appliedAt)}</b><div className="small muted truncate">{r.remarks}</div></div><StatusBadge status={r.status} /></button>))}</div></section>}
    </div>
  );
}

function Calendar() {
  const now = new Date(); const [y, setY] = useState(now.getFullYear()); const [m, setM] = useState(now.getMonth() + 1);
  const res = useFetch(() => api.get(`/api/resignations/calendar${qs({ year: y, month: m })}`), [y, m]);
  const step = (d) => { let nm = m + d, ny = y; if (nm < 1) { nm = 12; ny--; } if (nm > 12) { nm = 1; ny++; } setM(nm); setY(ny); };
  const first = new Date(y, m - 1, 1); const lead = (first.getDay() + 6) % 7; const dim = new Date(y, m, 0).getDate();
  const iso = (d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const on = (d) => (res.data || []).filter((e) => e.start.slice(0, 10) <= iso(d) && e.end.slice(0, 10) >= iso(d));
  return (
    <section className="card"><div className="card-head"><div><h3>Notice-period calendar</h3><p className="muted small">Notice periods and last working days.</p></div>
      <div className="row" style={{ gap: 6 }}><IconButton icon={ChevronLeft} label="Previous month" variant="secondary" onClick={() => step(-1)} /><b style={{ minWidth: 130, textAlign: 'center' }}>{MONTHS[m - 1]} {y}</b><IconButton icon={ChevronRight} label="Next month" variant="secondary" onClick={() => step(1)} /></div></div>
      <div className="card-pad stack">
        <div className="cal" role="grid" aria-label={`${MONTHS[m - 1]} ${y}`}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-h">{d}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={'l' + i} className="cal-c off" />)}
          {Array.from({ length: dim }).map((_, i) => { const ev = on(i + 1); return (<div key={i} className="cal-c"><span className="cal-d">{i + 1}</span>{ev.slice(0, 2).map((e) => <span key={e.resignationId + e.kind} className={`cal-e ${e.kind === 'LastWorkingDay' ? 'last' : ''}`} title={e.title}>{e.kind === 'LastWorkingDay' ? 'Last day: ' : ''}{e.employeeName.split(' ')[0]}</span>)}{ev.length > 2 && <span className="small muted">+{ev.length - 2} more</span>}</div>); })}</div>
        <DataState res={res} rows={2} isEmpty={(d) => d.length === 0} empty={<p className="muted small center">No notice periods or last working days this month.</p>}>
          {(d) => <div className="list">{d.map((e) => (<div className="list-item" key={e.resignationId + e.kind}><Badge tone={e.kind === 'LastWorkingDay' ? 'red' : 'peach'}>{e.kind === 'LastWorkingDay' ? 'Last working day' : 'Notice period'}</Badge><div className="grow"><b>{e.employeeName}</b><div className="small muted">{e.kind === 'LastWorkingDay' ? fmtDate(e.start) : `${fmtDate(e.start)} to ${fmtDate(e.end)}`}</div></div><StatusBadge status={e.status} /></div>))}</div>}
        </DataState>
      </div>
    </section>
  );
}

export default function Resignation() {
  useTitle('Resignation'); const { isAdmin, isManager, isStaff } = useAuth(); const toast = useToast(); const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || (isAdmin ? 'all' : 'mine'); const setTab = (t) => setSp({ tab: t }, { replace: true });
  const [open, setOpen] = useState(null); const [status, setStatus] = useState(''); const [run, setRun] = useState(false);
  const team = useFetch(() => api.get('/api/resignations/manager-queue'), [], { enabled: isManager }); const all = useFetch(() => api.get(`/api/resignations${qs({ status })}`), [status], { enabled: isStaff });
  const refresh = () => { team.reload({ silent: true }); all.reload({ silent: true }); };
  const process = async () => { setRun(true); try { const r = await api.post('/api/resignations/process-due'); toast.success(r.completed ? `${r.completed} resignation(s) marked Completed.` : 'Nothing was due today.'); all.reload({ silent: true }); } catch (x) { toast.error(x.message); } finally { setRun(false); } };
  return (
    <div className="stack lg"><PageHead title="Resignation" sub="Submit, track and approve resignations and notice periods." />
      <Tabs value={tab} onChange={setTab} items={[{ key: 'mine', label: 'My resignation', show: !isAdmin }, { key: 'team', label: 'Team', show: isManager, count: (team.data || []).filter((r) => r.canManagerAct).length }, { key: 'all', label: 'All resignations', show: isStaff }, { key: 'cal', label: 'Calendar' }]} />
      {tab === 'mine' && <Mine onOpen={setOpen} />}
      {tab === 'team' && <section className="card"><div className="card-head"><h3>Team resignations</h3></div><List res={team} onOpen={setOpen} empty="Your direct reports have not resigned." /></section>}
      {tab === 'all' && <section className="card"><div className="card-head"><h3>All resignations</h3><div className="row wrap"><select className="select" style={{ width: 'auto' }} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['PendingManager', 'PendingHr', 'PendingAdmin', 'Approved', 'Completed', 'RejectedByManager', 'RejectedByHr', 'RejectedByAdmin', 'Withdrawn'].map((s) => <option key={s} value={s}>{s.replace(/([a-z])([A-Z])/g, '$1 $2')}</option>)}</select>
        <Button variant="secondary" icon={Play} loading={run} onClick={process}>Run notice check</Button></div></div><List res={all} onOpen={setOpen} empty="No resignations match." /></section>}
      {tab === 'cal' && <Calendar />}
      {open && <Detail r={open} onClose={() => setOpen(null)} onChanged={refresh} />}
    </div>
  );
}
