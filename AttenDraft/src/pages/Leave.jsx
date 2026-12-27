import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, CalendarPlus, Gift, Scale } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtDateTime, fmtNum, leaveLabel, LEAVE_TYPES, todayStr } from '../lib/format.js';
import { validateLeave } from '../lib/validate.js';
import { Alert, ApprovalSteps, Badge, Button, DataState, Empty, FormError, Input, Modal, PageHead, Select, SkeletonCards, SkeletonTable, StatusBadge, Tabs, Textarea, useConfirm, useToast } from '../components/ui.jsx';
import Decision from '../components/Decision.jsx';

const sub = (who, at, remarks) => [who, at && fmtDateTime(at), remarks && `"${remarks}"`].filter(Boolean).join(' · ');
export function leaveSteps(r) {
  const s = r.status; const noMgr = r.managerId == null;
  const mgrState = noMgr ? 'done' : s === 'PendingManager' ? 'now' : s === 'RejectedByManager' ? 'bad' : s === 'Cancelled' && !r.managerActionAt ? 'wait' : 'done';
  const hrState = s === 'PendingHr' ? 'now' : s === 'RejectedByHr' ? 'bad' : s === 'Approved' ? 'done' : 'wait';
  const steps = [{ label: 'Applied', state: 'done', sub: fmtDateTime(r.createdAt) },
    { label: noMgr ? 'Manager (none assigned, goes to HR)' : `Manager: ${r.managerName}`, state: mgrState, sub: noMgr ? '' : sub('', r.managerActionAt, r.managerRemarks) || (s === 'PendingManager' ? 'Waiting for decision' : '') },
    { label: 'HR / Admin', state: hrState, sub: r.hrActionAt ? sub(r.hrActionByName, r.hrActionAt, r.hrRemarks) : s === 'PendingHr' ? 'Waiting for decision' : '' }];
  if (s === 'Cancelled') steps.push({ label: 'Cancelled by employee', state: 'bad' });
  return steps;
}

function ApplyModal({ balances, onClose, onDone }) {
  const toast = useToast();
  const eligible = balances.filter((b) => b.eligible);
  const f = useForm({ leaveType: eligible[0]?.leaveType || 'PrivilegeLeave', startDate: '', endDate: '', reason: '' }, (v) => validateLeave(v, todayStr()));
  const type = f.values.leaveType; const minDate = (() => { if (type !== 'SickLeave') return todayStr(); const d = new Date(); d.setDate(d.getDate() - 7); return todayStr(d); })();
  const save = f.submit(async (v) => { const r = await api.post('/api/leaves', { leaveType: v.leaveType, startDate: v.startDate, endDate: v.endDate, reason: v.reason.trim() }); toast.success(`Leave requested for ${fmtNum(r.days)} day(s).`); onDone(); });
  const bal = balances.find((b) => b.leaveType === type);
  return (
    <Modal title="Apply for leave" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={CalendarPlus} loading={f.busy} onClick={save}>Submit request</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <Select label="Leave type" required value={type} onChange={f.set('leaveType')}>{balances.map((b) => <option key={b.leaveType} value={b.leaveType} disabled={!b.eligible}>{b.name}{b.eligible ? ` (${fmtNum(b.available)} left)` : ' (not eligible)'}</option>)}</Select>
        {bal && !bal.eligible && bal.ineligibleReason && <Alert tone="warn">{bal.ineligibleReason}</Alert>}
        <div className="grid c2"><Input label="Start date" type="date" required min={minDate} value={f.values.startDate} onChange={(e) => { f.set('startDate')(e); if (!f.values.endDate || f.values.endDate < e.target.value) f.set('endDate')(e.target.value); }} error={f.errors.startDate} hint={type === 'SickLeave' ? 'Sick leave can be applied up to 7 days later.' : 'Leave cannot start in the past.'} />
          <Input label="End date" type="date" required min={f.values.startDate || minDate} value={f.values.endDate} onChange={f.set('endDate')} error={f.errors.endDate} /></div>
        <Textarea label="Reason" required value={f.values.reason} onChange={f.set('reason')} error={f.errors.reason} maxLength={1000} />
        <p className="hint">Weekends and holidays for your state are not counted. Requests cannot overlap or span two calendar years (except Maternity Leave).</p><button type="submit" hidden />
      </form>
    </Modal>
  );
}

function Detail({ id, rows, onClose, onChanged, mode }) {
  const r = rows.find((x) => x.id === id); const confirm = useConfirm(); const toast = useToast(); const [busy, setBusy] = useState(false);
  if (!r) return null;
  const cancel = async () => { if (!(await confirm({ title: 'Cancel this leave request?', message: 'Any compensatory-off days reserved for it will be released.', confirmText: 'Cancel request', cancelText: 'Keep it', danger: true }))) return; setBusy(true); try { await api.post(`/api/leaves/${r.id}/cancel`); toast.success('Leave request cancelled.'); onChanged(); onClose(); } catch (x) { toast.error(x.message); } finally { setBusy(false); } };
  const decide = (path) => async (approve, remarks) => { await api.post(`/api/leaves/${r.id}/${path}`, { approve, remarks: remarks || null }); onChanged(); onClose(); };
  return (
    <Modal title={`${leaveLabel(r.leaveType)} · ${fmtNum(r.days)} day${r.days === 1 ? '' : 's'}`} desc={mode !== 'mine' ? r.employeeName : undefined} onClose={onClose}
      footer={<>{r.canCancel && <Button variant="danger-ghost" loading={busy} onClick={cancel}>Cancel request</Button>}<Button variant="secondary" onClick={onClose}>Close</Button></>}>
      <div className="stack">
        <div className="row wrap" style={{ justifyContent: 'space-between' }}><StatusBadge status={r.status} /><span className="muted small">{fmtDate(r.startDate)} to {fmtDate(r.endDate)}</span></div>
        <dl className="kv"><dt>Reason</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{r.reason}</dd></dl>
        <h4>Approval progress</h4><ApprovalSteps steps={leaveSteps(r)} />
        {r.managerButtonsVisible && <Decision subject="this leave request" onDecide={decide('manager-decision')} />}
        {r.hrButtonsVisible && (<div className="stack sm">{!r.hrButtonsEnabled && <p className="hint">HR/Admin can decide once the manager has approved.</p>}<Decision subject="this leave request" enabled={r.hrButtonsEnabled} onDecide={decide('hr-decision')} /></div>)}
      </div>
    </Modal>
  );
}

function Table({ res, mode, onOpen, emptyText }) {
  return (
    <DataState res={res} skeleton={<SkeletonTable cols={5} />} empty={<Empty icon={CalendarCheck} title="Nothing here" text={emptyText} />}>
      {(d) => (<div className="table-wrap"><table className="table"><thead><tr>{mode !== 'mine' && <th>Employee</th>}<th>Type</th><th>Dates</th><th className="num">Days</th><th>Status</th><th /></tr></thead>
        <tbody>{d.map((r) => (<tr key={r.id} className="click" tabIndex={0} onClick={() => onOpen(r.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r.id)}>
          {mode !== 'mine' && <td><b>{r.employeeName}</b></td>}<td>{leaveLabel(r.leaveType)}</td><td>{fmtDate(r.startDate, { day: 'numeric', month: 'short' })} to {fmtDate(r.endDate)}</td><td className="num">{fmtNum(r.days)}</td>
          <td><StatusBadge status={r.status} /></td><td className="num hide-sm">{(r.managerButtonsVisible || (r.hrButtonsVisible && r.hrButtonsEnabled)) && <Badge tone="peach">Needs your decision</Badge>}</td></tr>))}</tbody></table></div>)}
    </DataState>
  );
}

export default function Leave() {
  useTitle('Leave'); const { isManager, isStaff } = useAuth(); const [sp, setSp] = useSearchParams(); const tab = sp.get('tab') || 'mine'; const setTab = (t) => setSp(t === 'mine' ? {} : { tab: t }, { replace: true });
  const [apply, setApply] = useState(false); const [open, setOpen] = useState(null); const [status, setStatus] = useState(''); const [balFor, setBalFor] = useState(null);
  const bal = useFetch(() => api.get('/api/leaves/balances')); const mine = useFetch(() => api.get('/api/leaves/my')); const comp = useFetch(() => api.get('/api/leaves/comp-offs'));
  const team = useFetch(() => api.get('/api/leaves/manager-queue'), [], { enabled: isManager }); const all = useFetch(() => api.get(`/api/leaves${qs({ status })}`), [status], { enabled: isStaff });
  const refresh = () => { bal.reload({ silent: true }); mine.reload({ silent: true }); comp.reload({ silent: true }); isManager && team.reload({ silent: true }); isStaff && all.reload({ silent: true }); };
  const cur = tab === 'team' ? team : tab === 'all' ? all : mine; const need = (team.data || []).filter((x) => x.managerButtonsVisible).length;
  return (
    <div className="stack lg">
      <PageHead title="Leave" sub="Balances, requests and approvals."><Button icon={CalendarPlus} onClick={() => setApply(true)} disabled={!bal.data}>Apply for leave</Button></PageHead>
      <Tabs value={tab} onChange={setTab} items={[{ key: 'mine', label: 'My leave' }, { key: 'team', label: 'Team approvals', show: isManager, count: need }, { key: 'all', label: 'All requests', show: isStaff }]} />
      {tab === 'mine' && (<>
        <DataState res={bal} skeleton={<SkeletonCards n={3} h={110} />} isEmpty={() => false}>
          {(d) => <div className="grid c3">{d.map((b) => (
            <div key={b.leaveType} className="card card-pad stack sm" style={b.eligible ? undefined : { opacity: .6 }}>
              <div className="row between"><b>{b.name}</b>{!b.eligible && <Badge>Not eligible</Badge>}</div>
              <div className="row" style={{ alignItems: 'baseline', gap: 6 }}><span style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 650 }}>{fmtNum(b.available)}</span><span className="muted small">{b.leaveType === 'CompOff' ? 'days available' : `of ${fmtNum(b.entitlement)} left`}</span></div>
              {b.leaveType !== 'CompOff' && <div className="progress"><i style={{ width: `${b.entitlement ? Math.min(100, ((b.used + b.pending) / b.entitlement) * 100) : 0}%` }} /></div>}
              <div className="small muted">{fmtNum(b.used)} used · {fmtNum(b.pending)} pending{!b.eligible && b.ineligibleReason ? ` · ${b.ineligibleReason}` : ''}</div></div>))}</div>}
        </DataState>
        <section className="card"><div className="card-head"><h3>My requests</h3></div><Table res={mine} mode="mine" onOpen={setOpen} emptyText="Apply for leave to see your requests here." /></section>
        <DataState res={comp} skeleton={null} empty={null} isEmpty={(d) => d.length === 0}>
          {(d) => (<section className="card"><div className="card-head"><h3>Compensatory-off days</h3><span className="muted small">One day per holiday worked, valid for 90 days</span></div>
            <div className="list">{d.map((c) => (<div className="list-item" key={c.id}><Gift size={18} className="muted" /><div className="grow"><b>{c.holidayName}</b><div className="small muted">Worked {fmtDate(c.workedDate)} · expires {fmtDate(c.expiresOn)}</div></div><Badge tone={c.allocated ? 'blue' : c.expired ? 'neutral' : 'green'}>{c.allocated ? 'Used' : c.expired ? 'Expired' : 'Available'}</Badge></div>))}</div></section>)}
        </DataState>
      </>)}
      {tab === 'team' && <section className="card"><div className="card-head"><div><h3>Team approvals</h3><p className="muted small">Step 1: leave requests from your direct reports.</p></div></div><Table res={team} mode="team" onOpen={setOpen} emptyText="No leave requests from your team." /></section>}
      {tab === 'all' && (<section className="card"><div className="card-head"><div><h3>All requests</h3><p className="muted small">Step 2: HR / Admin decide after the manager approves.</p></div>
        <div className="row"><select className="select" style={{ width: 'auto' }} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['PendingManager', 'PendingHr', 'Approved', 'RejectedByManager', 'RejectedByHr', 'Cancelled'].map((s) => <option key={s} value={s}>{s.replace(/([a-z])([A-Z])/g, '$1 $2')}</option>)}</select></div></div>
        <Table res={all} mode="all" onOpen={setOpen} emptyText="No requests match this filter." /></section>)}
      {apply && bal.data && <ApplyModal balances={bal.data} onClose={() => setApply(false)} onDone={() => { setApply(false); refresh(); }} />}
      {open && <Detail id={open} rows={cur.data || []} mode={tab} onClose={() => setOpen(null)} onChanged={refresh} />}
    </div>
  );
}
