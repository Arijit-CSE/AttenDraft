import { useEffect, useState } from 'react';
import { FileText, KeyRound, Mail, Pencil, Plus, Power, Search, UserPlus, Users } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useDebounced, useFetch, useForm, useTitle } from '../lib/hooks.js';
import { DESIGNATIONS, designationLabel, fmtDate, todayStr } from '../lib/format.js';
import { validateEmployee } from '../lib/validate.js';
import { Alert, Avatar, Badge, Button, DataState, Empty, FormError, IconButton, Input, Modal, PageHead, Pagination, Select, SkeletonTable, Tabs, Textarea, useConfirm, useToast } from '../components/ui.jsx';
import Documents from '../components/Documents.jsx';

const GENDERS = ['Male', 'Female', 'Other']; const MARITAL = ['Single', 'Married', 'Divorced', 'Widowed'];

function EmployeeModal({ item, employees, states, onClose, onDone }) {
  const { isAdmin } = useAuth(); const toast = useToast(); const creating = !item;
  const ext = useFetch(() => api.get(`/api/employees/${item.id}/extended-profile`), [item?.id], { enabled: !creating });
  const f = useForm({ fullName: item?.fullName || '', email: item?.email || '', role: item?.role || 'Employee', designation: item?.designation || 'Developer', department: item?.department || '', joinDate: item?.joinDate?.slice(0, 10) || todayStr(),
    managerId: item?.managerId ?? '', phone: '', address: '', dateOfBirth: '', gender: '', maritalStatus: '', stateCode: '' }, (v) => validateEmployee(v, { creating }));
  useEffect(() => { if (ext.data) f.setValues((s) => ({ ...s, gender: ext.data.gender || '', maritalStatus: ext.data.maritalStatus || '', stateCode: ext.data.stateCode || '' })); }, [ext.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = f.submit(async (v) => {
    const base = { fullName: v.fullName.trim(), email: v.email.trim(), role: v.role, designation: v.designation, department: v.department.trim(), joinDate: v.joinDate, managerId: v.managerId === '' ? null : Number(v.managerId) };
    if (creating) {
      const r = await api.post('/api/employees', { ...base, phone: v.phone.trim() || null, address: v.address.trim() || null, dateOfBirth: v.dateOfBirth || null, gender: v.gender || null, maritalStatus: v.maritalStatus || null, stateCode: v.stateCode || null });
      onDone(r);
    } else {
      await api.put(`/api/employees/${item.id}`, { ...base, password: null });
      await api.put(`/api/employees/${item.id}/extended-profile`, { gender: v.gender || null, maritalStatus: v.maritalStatus || null, stateCode: v.stateCode || null });
      toast.success('Employee updated.'); onDone();
    }
  });
  const mgrs = employees.filter((e) => e.isActive && e.id !== item?.id);
  return (
    <Modal wide title={creating ? 'Add employee' : `Edit ${item.fullName}`} desc={creating ? 'An employee ID and a temporary password are generated and emailed automatically. You never see the password.' : undefined} onClose={onClose}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={creating ? UserPlus : undefined} loading={f.busy} onClick={save}>{creating ? 'Create employee' : 'Save changes'}</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <div className="grid c2"><Input label="Full name" required value={f.values.fullName} onChange={f.set('fullName')} error={f.errors.fullName} /><Input label="Work email" type="email" required value={f.values.email} onChange={f.set('email')} error={f.errors.email} /></div>
        <div className="grid c3"><Select label="Role" value={f.values.role} onChange={f.set('role')} error={f.errors.role}><option>Employee</option><option>HR</option>{isAdmin && <option>Admin</option>}</Select>
          <Select label="Designation" value={f.values.designation} onChange={f.set('designation')}>{DESIGNATIONS.map((d) => <option key={d} value={d}>{designationLabel(d)}</option>)}</Select>
          <Input label="Department" required value={f.values.department} onChange={f.set('department')} error={f.errors.department} /></div>
        <div className="grid c2"><Input label="Join date" type="date" required value={f.values.joinDate} onChange={f.set('joinDate')} error={f.errors.joinDate} />
          <Select label="Reporting manager" value={f.values.managerId} onChange={f.set('managerId')} error={f.errors.managerId} hint="Approves leave and resignation first. Leave empty to route directly to HR."><option value="">No manager</option>{mgrs.map((m) => <option key={m.id} value={m.id}>{m.fullName} ({designationLabel(m.designation)})</option>)}</Select></div>
        <h4>Personal & eligibility</h4>
        <div className="grid c3"><Select label="Gender" value={f.values.gender} onChange={f.set('gender')} hint="Used for paternal/maternity eligibility"><option value="">Not set</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</Select>
          <Select label="Marital status" value={f.values.maritalStatus} onChange={f.set('maritalStatus')}><option value="">Not set</option>{MARITAL.map((g) => <option key={g}>{g}</option>)}</Select>
          <Select label="State" value={f.values.stateCode} onChange={f.set('stateCode')} hint="Drives the holiday calendar"><option value="">Not set</option>{states.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</Select></div>
        {creating && (<><div className="grid c2"><Input label="Phone" type="tel" value={f.values.phone} onChange={f.set('phone')} error={f.errors.phone} /><Input label="Date of birth" type="date" value={f.values.dateOfBirth} onChange={f.set('dateOfBirth')} error={f.errors.dateOfBirth} max={todayStr()} /></div><Textarea label="Address" value={f.values.address} onChange={f.set('address')} style={{ minHeight: 70 }} /></>)}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function Directory({ employees, states }) {
  const { user, isAdmin } = useAuth(); const toast = useToast(); const confirm = useConfirm();
  const [q, setQ] = useState(''); const dq = useDebounced(q); const [page, setPage] = useState(1); const [modal, setModal] = useState(null); const [docs, setDocs] = useState(null); const [created, setCreated] = useState(null); const [busy, setBusy] = useState(null);
  useEffect(() => setPage(1), [dq]);
  const res = useFetch(() => api.get(`/api/employees/paged${qs({ page, pageSize: 10, search: dq })}`), [page, dq]);
  const locked = (e) => !isAdmin && e.role === 'Admin';
  const resend = async (e) => { setBusy(e.id); try { const r = await api.post(`/api/employees/${e.id}/resend-credentials`); toast.success(r.message || 'Credentials sent.'); } catch (x) { toast.error(x.message); } finally { setBusy(null); } };
  const toggle = async (e) => {
    const next = !e.isActive;
    if (!(await confirm({ title: `${next ? 'Activate' : 'Deactivate'} ${e.fullName}?`, message: next ? 'They will be able to sign in again.' : 'They will no longer be able to sign in and will be left out of attendance rosters. History is kept.', confirmText: next ? 'Activate' : 'Deactivate', danger: !next }))) return;
    setBusy(e.id); try { await api.put(`/api/employees/${e.id}/status`, { isActive: next }); toast.success(`${e.fullName} ${next ? 'activated' : 'deactivated'}.`); res.reload({ silent: true }); } catch (x) { toast.error(x.message); } finally { setBusy(null); }
  };
  return (
    <section className="card">
      <div className="card-head"><div className="row grow" style={{ position: 'relative', minWidth: 220 }}><Search size={17} style={{ position: 'absolute', left: 13, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Search by name, email or department" aria-label="Search employees" value={q} onChange={(e) => setQ(e.target.value)} /></div><Button icon={Plus} onClick={() => setModal({})}>Add employee</Button></div>
      <DataState res={res} skeleton={<SkeletonTable cols={6} rows={8} />} isEmpty={(d) => d.items.length === 0} empty={<Empty icon={Users} title={dq ? 'No employees match' : 'No employees yet'} text={dq ? 'Try a different search.' : 'Add the first employee.'} />}>
        {(d) => (<><div className="table-wrap"><table className="table"><thead><tr><th>Employee</th><th className="hide-sm">Designation</th><th className="hide-sm">Department</th><th className="hide-sm">Manager</th><th className="hide-sm">Joined</th><th>Status</th><th /></tr></thead>
          <tbody>{d.items.map((e) => (<tr key={e.id}><td><div className="row"><Avatar name={e.fullName} /><div style={{ minWidth: 0 }}><b className="truncate" style={{ display: 'block' }}>{e.fullName}</b><span className="small muted truncate" style={{ display: 'block' }}>{e.email}</span></div></div></td>
            <td className="hide-sm">{designationLabel(e.designation)}{e.role !== 'Employee' && <> <Badge tone="blue">{e.role}</Badge></>}</td><td className="hide-sm">{e.department}</td><td className="hide-sm">{e.managerName || <span className="muted">-</span>}</td><td className="hide-sm" style={{ whiteSpace: 'nowrap' }}>{fmtDate(e.joinDate)}</td>
            <td><Badge tone={e.isActive ? 'green' : 'red'}>{e.isActive ? 'Active' : 'Inactive'}</Badge></td>
            <td className="num" style={{ whiteSpace: 'nowrap' }}><IconButton icon={Pencil} label={`Edit ${e.fullName}`} disabled={locked(e)} onClick={() => setModal(e)} /><IconButton icon={FileText} label={`Documents of ${e.fullName}`} onClick={() => setDocs(e)} />
              <IconButton icon={Mail} label={`Resend credentials to ${e.fullName}`} disabled={locked(e) || !e.isActive || busy === e.id} onClick={() => resend(e)} />{isAdmin && <IconButton icon={Power} label={`${e.isActive ? 'Deactivate' : 'Activate'} ${e.fullName}`} disabled={e.id === user.id || busy === e.id} onClick={() => toggle(e)} />}</td></tr>))}</tbody></table></div>
          <Pagination page={d.page} pageSize={d.pageSize} total={d.totalCount} onPage={setPage} /></>)}
      </DataState>
      {modal && <EmployeeModal item={modal.id ? modal : null} employees={employees} states={states} onClose={() => setModal(null)} onDone={(r) => { setModal(null); res.reload({ silent: true }); if (r) setCreated(r); }} />}
      {docs && <Modal drawer title={`${docs.fullName}: documents`} onClose={() => setDocs(null)}><Documents employeeId={docs.id} /></Modal>}
      {created && (<Modal title="Employee created" onClose={() => setCreated(null)} footer={<Button onClick={() => setCreated(null)}>Done</Button>}>
        <div className="stack">{created.employeeCode && <div className="row" style={{ gap: 10 }}><KeyRound size={18} className="muted" /><span>Employee ID <b className="mono">{created.employeeCode}</b></span></div>}
          <Alert tone={created.emailSent ? 'ok' : 'warn'}>{created.message}</Alert>{!created.emailSent && <p className="muted small">The account exists. Use the envelope icon on the employee row to resend credentials once email is working.</p>}</div></Modal>)}
    </section>
  );
}

function Overview() {
  const res = useFetch(async () => {
    const overview = await api.get('/api/profile-documents/overview');
    return Promise.all(overview.map(async (o) => {
      const docs = await api.get(`/api/profile-documents/employees/${o.employeeId}`);
      return {
        ...o,
        completed: docs.filter((d) => d.id).length,
        total: docs.length,
        missing: docs.filter((d) => !d.id).map((d) => d.type),
      };
    }));
  }); const [sel, setSel] = useState(null);
  return (
    <section className="card"><div className="card-head"><div><h3>Document completion</h3><p className="muted small">Identity and education documents each employee has provided.</p></div></div>
      <DataState res={res} skeleton={<SkeletonTable cols={4} />} empty={<Empty title="No employees" />}>
        {(d) => (<div className="table-wrap"><table className="table"><thead><tr><th>Employee</th><th className="hide-sm">Department</th><th style={{ minWidth: 150 }}>Completed</th><th className="hide-sm">Missing</th></tr></thead>
          <tbody>{d.map((o) => (<tr key={o.employeeId} className="click" tabIndex={0} onClick={() => setSel(o)} onKeyDown={(e) => e.key === 'Enter' && setSel(o)}><td><b>{o.employeeName}</b><div className="small muted">{o.employeeCode}</div></td><td className="hide-sm">{o.department}</td>
            <td><div className="row" style={{ gap: 8 }}><div className="progress grow"><i style={{ width: `${(o.completed / o.total) * 100}%` }} /></div><span className="small">{o.completed}/{o.total}</span></div></td><td className="hide-sm small muted">{o.missing.length ? o.missing.map((m) => m.replace(/([a-z])([A-Z])/g, '$1 $2')).join(', ') : <Badge tone="green">Complete</Badge>}</td></tr>))}</tbody></table></div>)}
      </DataState>
      {sel && <Modal drawer title={`${sel.employeeName}: documents`} onClose={() => setSel(null)}><Documents employeeId={sel.employeeId} /></Modal>}
    </section>
  );
}

export default function People() {
  useTitle('People'); const [tab, setTab] = useState('dir');
  const emps = useFetch(() => api.get('/api/employees')); const states = useFetch(() => api.get('/api/holidays/states'));
  return (
    <div className="stack lg"><PageHead title="People" sub="Employee records, onboarding and documents." />
      <Tabs value={tab} onChange={setTab} items={[{ key: 'dir', label: 'Employees' }, { key: 'docs', label: 'Documents overview' }]} />
      {tab === 'dir' ? <Directory employees={emps.data || []} states={states.data || []} /> : <Overview />}
    </div>
  );
}
