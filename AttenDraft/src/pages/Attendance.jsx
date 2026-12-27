import { useState } from 'react';
import { Download, Pencil, Search } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtHours, fmtTime, MONTHS, monthStart, parseApiTime, todayStr } from '../lib/format.js';
import { Badge, Button, DataState, Empty, FormError, IconButton, Input, Modal, PageHead, Select, SkeletonTable, StatusBadge, Tabs, useToast } from '../components/ui.jsx';
import PunchCard from '../components/PunchCard.jsx';

function MyAttendance() {
  const now = new Date(); const [m, setM] = useState(now.getMonth() + 1); const [y, setY] = useState(now.getFullYear());
  const [tick, setTick] = useState(0);
  const res = useFetch(() => api.get(`/api/attendance/my${qs({ month: m, year: y })}`), [m, y, tick]);
  return (
    <div className="stack lg">
      <PunchCard onChange={() => setTick((t) => t + 1)} />
      <section className="card">
        <div className="card-head"><h3>History</h3>
          <div className="row"><select className="select" style={{ width: 'auto' }} aria-label="Month" value={m} onChange={(e) => setM(Number(e.target.value))}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
            <select className="select" style={{ width: 'auto' }} aria-label="Year" value={y} onChange={(e) => setY(Number(e.target.value))}>{[now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()].map((v) => <option key={v}>{v}</option>)}</select></div></div>
        <DataState res={res} skeleton={<SkeletonTable cols={5} />} empty={<Empty title="No attendance recorded" text="Days you check in will appear here." />}>
          {(d) => (<>
            <div className="row wrap small muted" style={{ padding: '10px 20px', gap: 18 }}><span><b style={{ color: 'var(--ink)' }}>{d.length}</b> {d.length === 1 ? 'day' : 'days'} recorded</span><span><b style={{ color: 'var(--ink)' }}>{fmtHours(d.reduce((s, a) => s + (a.workedHours || 0), 0))}</b> total worked</span></div>
            <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Status</th></tr></thead>
              <tbody>{[...d].sort((a, b) => b.date.localeCompare(a.date)).map((a) => (<tr key={a.date}><td>{fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td><td>{fmtTime(a.checkIn)}</td><td>{fmtTime(a.checkOut)}</td><td>{fmtHours(a.workedHours)}</td><td><StatusBadge status={a.status} /></td></tr>))}</tbody></table></div></>)}
        </DataState>
      </section>
    </div>
  );
}

function ExportModal({ onClose }) {
  const toast = useToast(); const emps = useFetch(() => api.get('/api/employees'));
  const f = useForm({ from: monthStart(), to: todayStr(), employeeId: '' }, (v) => {
    const e = {}; if (!v.from) e.from = 'Pick a start date.'; if (!v.to) e.to = 'Pick an end date.';
    if (v.from && v.to) { if (v.to < v.from) e.to = 'End date cannot be before the start date.'; else if (v.to > todayStr()) e.to = 'The end date cannot be in the future.'; else if ((new Date(v.to) - new Date(v.from)) / 86400000 + 1 > 366) e.to = 'The period can be at most 366 days.'; }
    return e;
  });
  const go = f.submit(async (v) => { await api.download(`/api/attendance/export${qs({ from: v.from, to: v.to, employeeId: v.employeeId })}`, `attendance_${v.from}_${v.to}.xlsx`); toast.success('Excel report downloaded.'); onClose(); });
  return (
    <Modal title="Export attendance to Excel" desc="Two sheets: daily attendance and a per-employee summary." onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Download} loading={f.busy} onClick={go}>Download</Button></>}>
      <form className="stack" onSubmit={go} noValidate><FormError>{f.formError}</FormError>
        <div className="grid c2"><Input label="From" type="date" required value={f.values.from} max={todayStr()} onChange={f.set('from')} error={f.errors.from} /><Input label="To" type="date" required value={f.values.to} max={todayStr()} onChange={f.set('to')} error={f.errors.to} /></div>
        <Select label="Employee" value={f.values.employeeId} onChange={f.set('employeeId')} hint="Leave on 'Everyone' for the full report.">
          <option value="">Everyone</option>{(emps.data || []).filter((e) => e.isActive).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select><button type="submit" hidden /></form>
    </Modal>
  );
}

const istTime = (s) => s ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(parseApiTime(s)) : '';

function EditAttendanceModal({ row, onClose, onDone }) {
  const toast = useToast();
  const f = useForm({ checkIn: istTime(row.checkIn), checkOut: istTime(row.checkOut) }, (v) => {
    const e = {};
    if (!v.checkIn) e.checkIn = 'Enter a check-in time.';
    if (v.checkOut && v.checkOut < v.checkIn) e.checkOut = 'Check-out cannot be earlier than check-in.';
    return e;
  });
  const save = f.submit(async (v) => {
    const updated = await api.put(`/api/attendance/${row.employeeId}`, {
      date: row.date,
      checkIn: `${row.date}T${v.checkIn}:00+05:30`,
      checkOut: v.checkOut ? `${row.date}T${v.checkOut}:00+05:30` : null,
    });
    toast.success('Attendance updated.');
    onDone(updated);
  });
  return (
    <Modal title={`Edit attendance · ${row.employeeName}`} desc={fmtDate(row.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.busy} onClick={save}>Save changes</Button></>}>
      <form className="stack" onSubmit={save} noValidate>
        <FormError>{f.formError}</FormError>
        <div className="grid c2">
          <Input label="Check-in" type="time" required value={f.values.checkIn} onChange={f.set('checkIn')} error={f.errors.checkIn} />
          <Input label="Check-out" type="time" value={f.values.checkOut} onChange={f.set('checkOut')} error={f.errors.checkOut} />
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function Roster() {
  const [date, setDate] = useState(todayStr()); const [q, setQ] = useState(''); const [exp, setExp] = useState(false); const [edit, setEdit] = useState(null);
  const res = useFetch(() => api.get(`/api/attendance/all${qs({ date })}`), [date]);
  const rows = (res.data || []).filter((r) => r.employeeName.toLowerCase().includes(q.toLowerCase()));
  const c = (s) => (res.data || []).filter((r) => r.status === s).length;
  return (
    <section className="card">
      <div className="card-head"><div><h3>Daily roster</h3><p className="muted small">Active employees. No record means Absent.</p></div><Button variant="secondary" icon={Download} onClick={() => setExp(true)}>Export Excel</Button></div>
      <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)' }}>
        <input type="date" className="input" style={{ width: 'auto' }} aria-label="Roster date" value={date} max={todayStr()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <div className="grow" style={{ position: 'relative', minWidth: 200 }}><Search size={17} style={{ position: 'absolute', left: 13, top: 13, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Search employee" aria-label="Search employee" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {res.data && <div className="row wrap" style={{ gap: 8 }}><Badge tone="green">{c('Present')} present</Badge><Badge tone="blue">{c('Working')} working</Badge><Badge tone="red">{c('Absent')} absent</Badge></div>}
      </div>
      <DataState res={res} skeleton={<SkeletonTable cols={5} />} isEmpty={() => false}>
        {() => rows.length === 0 ? <Empty title="No matching employees" /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Employee</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{rows.map((r) => (<tr key={r.employeeId}><td><b>{r.employeeName}</b></td><td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td><td>{fmtHours(r.workedHours)}</td><td><StatusBadge status={r.status} /></td><td>{r.id > 0 && <IconButton icon={Pencil} label={`Edit ${r.employeeName}'s attendance`} onClick={() => setEdit(r)} />}</td></tr>))}</tbody></table></div>)}
      </DataState>
      {exp && <ExportModal onClose={() => setExp(false)} />}
      {edit && <EditAttendanceModal row={edit} onClose={() => setEdit(null)} onDone={(updated) => {
        setEdit(null);
        res.setData((rows) => rows.map((r) => r.employeeId === updated.employeeId ? updated : r));
      }} />}
    </section>
  );
}

export default function Attendance() {
  useTitle('Attendance'); const { isStaff } = useAuth(); const [tab, setTab] = useState('my');
  return (
    <div className="stack lg">
      <PageHead title="Attendance" sub="Check in, check out and review your days." />
      {isStaff && <Tabs value={tab} onChange={setTab} items={[{ key: 'my', label: 'My attendance' }, { key: 'roster', label: 'Daily roster' }]} />}
      {tab === 'my' ? <MyAttendance /> : <Roster />}
    </div>
  );
}
