import { useEffect, useState } from 'react';
import { AlertTriangle, Download, FileText, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { markRead } from '../lib/readState.js';
import { designationLabel, fmtMoney, MONTHS, monthName } from '../lib/format.js';
import { validatePayroll } from '../lib/validate.js';
import { Alert, Badge, Button, DataState, Empty, FormError, IconButton, Input, Modal, PageHead, Select, SkeletonTable, Tabs, useConfirm, useToast } from '../components/ui.jsx';

const EARN = [['basic', 'Basic'], ['hra', 'HRA'], ['bonus', 'Bonus'], ['specialAllowance', 'Special allowance']];
const DEDUCT = [['pf', 'PF'], ['medicalInsurance', 'Medical insurance'], ['gratuity', 'Gratuity'], ['professionalTax', 'Professional tax']];
const sum = (o, keys) => keys.reduce((s, [k]) => s + (Number(o[k]) || 0), 0);

function useDownload() {
  const toast = useToast(); const [busy, setBusy] = useState(null);
  return [busy, async (p) => { setBusy(p.id); try { await api.download(`/api/payroll/${p.id}/pdf`, `Payslip_${p.employeeName || 'me'}_${monthName(p.month)}_${p.year}.pdf`); } catch (x) { toast.error(x.message); } finally { setBusy(null); } }];
}

function Readiness({ employeeId }) {
  const res = useFetch(() => api.get(`/api/payroll/payslip-readiness${qs({ employeeId })}`), [employeeId]);
  if (res.loading || res.error || !res.data || res.data.ready) return null;
  return (<Alert tone="warn" icon={AlertTriangle}><b>Payslips are on hold.</b> {employeeId ? 'This employee still needs:' : 'Please complete your profile first. Missing:'} {res.data.missing.join(', ')}.{!employeeId && <div style={{ marginTop: 10 }}><Button to="/profile" variant="secondary" size="sm">Open my profile</Button></div>}</Alert>);
}

function MySlips() {
  const { user } = useAuth(); const [year, setYear] = useState(new Date().getFullYear()); const res = useFetch(() => api.get(`/api/payroll/my${qs({ year })}`), [year]); const [busy, dl] = useDownload();
  useEffect(() => {
    if (Array.isArray(res.data)) markRead(user?.id, 'payslips', res.data.map((p) => p.id));
  }, [res.data, user?.id]);
  return (
    <div className="stack lg">
      <Readiness />
      <section className="card"><div className="card-head"><h3>My payslips</h3><select className="select" style={{ width: 'auto' }} aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>{[0, 1, 2, 3].map((i) => new Date().getFullYear() - i).map((y) => <option key={y}>{y}</option>)}</select></div>
        <DataState res={res} skeleton={<SkeletonTable cols={5} />} empty={<Empty icon={Wallet} title={`No payslips for ${year}`} text="Your payslips appear here once HR publishes them." />}>
          {(d) => (<div className="table-wrap"><table className="table"><thead><tr><th>Period</th><th className="num hide-sm">Gross</th><th className="num hide-sm">Deductions</th><th className="num">Net salary</th><th /></tr></thead>
            <tbody>{[...d].sort((a, b) => b.year - a.year || b.month - a.month).map((p) => (<tr key={p.id}><td><b>{monthName(p.month)} {p.year}</b></td><td className="num hide-sm">{fmtMoney(p.gross)}</td><td className="num hide-sm">{fmtMoney(p.totalDeductions)}</td><td className="num"><b>{fmtMoney(p.netSalary)}</b></td>
              <td className="num"><Button size="sm" variant="secondary" icon={Download} loading={busy === p.id} onClick={() => dl(p)}>PDF</Button></td></tr>))}</tbody></table></div>)}
        </DataState></section>
    </div>
  );
}

function PayrollModal({ item, employees, onClose, onDone }) {
  const toast = useToast(); const now = new Date();
  const init = item ? { employeeId: item.employeeId, month: item.month, year: item.year, ...Object.fromEntries([...EARN, ...DEDUCT].map(([k]) => [k, item[k]])) } : { employeeId: '', month: now.getMonth() + 1, year: now.getFullYear(), ...Object.fromEntries([...EARN, ...DEDUCT].map(([k]) => [k, ''])) };
  const f = useForm(init, validatePayroll); const v = f.values; const gross = sum(v, EARN), ded = sum(v, DEDUCT);
  const save = f.submit(async () => { const num = (k) => Number(v[k] === '' ? 0 : v[k]); await api.post('/api/payroll', { employeeId: Number(v.employeeId), month: Number(v.month), year: Number(v.year), ...Object.fromEntries([...EARN, ...DEDUCT].map(([k]) => [k === 'hra' ? 'HRA' : k === 'pf' ? 'PF' : k, num(k)])) }); toast.success('Payroll saved.'); onDone(); });
  const Amount = ([k, l]) => <Input key={k} label={l} type="number" min="0" step="0.01" inputMode="decimal" value={v[k]} onChange={f.set(k)} error={f.errors[k]} placeholder="0.00" />;
  return (
    <Modal wide title={item ? 'Update payroll' : 'Add payroll'} desc="Saving again for the same employee and month updates the existing record." onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.busy} onClick={save}>Save payroll</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <div className="grid c3"><Select label="Employee" required value={v.employeeId} onChange={f.set('employeeId')} error={f.errors.employeeId} disabled={!!item}><option value="">Choose...</option>{employees.filter((e) => e.isActive).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select>
          <Select label="Month" required value={v.month} onChange={f.set('month')} error={f.errors.month} disabled={!!item}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select>
          <Input label="Year" required type="number" value={v.year} onChange={f.set('year')} error={f.errors.year} disabled={!!item} /></div>
        {v.employeeId && <Readiness employeeId={v.employeeId} />}
        <div className="grid c2"><div className="stack"><h4>Earnings</h4>{EARN.map(Amount)}</div><div className="stack"><h4>Deductions</h4>{DEDUCT.map(Amount)}</div></div>
        <div className="card card-pad row wrap between" style={{ background: 'var(--peach-3)', boxShadow: 'none' }}><span>Gross <b>{fmtMoney(gross)}</b></span><span>Deductions <b>{fmtMoney(ded)}</b></span><span>Net salary <b style={{ fontSize: '1.15rem', color: 'var(--brand)' }}>{fmtMoney(gross - ded)}</b></span></div><button type="submit" hidden />
      </form>
    </Modal>
  );
}

function PayrollAdmin() {
  const toast = useToast(); const confirm = useConfirm(); const now = new Date(); const [m, setM] = useState(now.getMonth() + 1); const [y, setY] = useState(now.getFullYear()); const [modal, setModal] = useState(null); const [busy, dl] = useDownload();
  const emps = useFetch(() => api.get('/api/employees')); const res = useFetch(() => api.get(`/api/payroll${qs({ month: m, year: y })}`), [m, y]);
  const del = async (p) => { if (!(await confirm({ title: `Delete ${p.employeeName}'s ${monthName(p.month)} ${p.year} payroll?`, message: 'The employee will no longer see this payslip.', confirmText: 'Delete', danger: true }))) return; try { await api.del(`/api/payroll/${p.id}`); toast.success('Payroll deleted.'); res.reload({ silent: true }); } catch (x) { toast.error(x.message); } };
  return (
    <section className="card"><div className="card-head"><h3>Payroll records</h3><div className="row wrap"><select className="select" style={{ width: 'auto' }} aria-label="Month" value={m} onChange={(e) => setM(Number(e.target.value))}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
      <input className="input" type="number" style={{ width: 96 }} aria-label="Year" value={y} onChange={(e) => setY(Number(e.target.value))} /><Button icon={Plus} onClick={() => setModal({})}>Add payroll</Button></div></div>
      <DataState res={res} skeleton={<SkeletonTable cols={5} />} empty={<Empty icon={FileText} title={`No payroll for ${monthName(m)} ${y}`} text="Add a payroll record to publish a payslip." action={<Button icon={Plus} onClick={() => setModal({})}>Add payroll</Button>} />}>
        {(d) => (<div className="table-wrap"><table className="table"><thead><tr><th>Employee</th><th className="hide-sm">Designation</th><th className="num hide-sm">Gross</th><th className="num hide-sm">Deductions</th><th className="num">Net</th><th /></tr></thead>
          <tbody>{d.map((p) => (<tr key={p.id}><td><b>{p.employeeName}</b></td><td className="hide-sm">{designationLabel(p.designation)}</td><td className="num hide-sm">{fmtMoney(p.gross)}</td><td className="num hide-sm">{fmtMoney(p.totalDeductions)}</td><td className="num"><b>{fmtMoney(p.netSalary)}</b></td>
            <td className="num" style={{ whiteSpace: 'nowrap' }}><IconButton icon={Download} label={`Download payslip for ${p.employeeName}`} disabled={busy === p.id} onClick={() => dl(p)} /><IconButton icon={Pencil} label={`Edit payroll of ${p.employeeName}`} onClick={() => setModal(p)} /><IconButton icon={Trash2} label={`Delete payroll of ${p.employeeName}`} onClick={() => del(p)} /></td></tr>))}</tbody></table></div>)}
      </DataState>
      {modal && <PayrollModal item={modal.id ? modal : null} employees={emps.data || []} onClose={() => setModal(null)} onDone={() => { setModal(null); res.reload({ silent: true }); }} />}
    </section>
  );
}

export default function Payslips() {
  useTitle('Payslips'); const { isStaff } = useAuth(); const [tab, setTab] = useState('mine');
  return (<div className="stack lg"><PageHead title="Payslips" sub="Download your salary slips as PDF." />
    {isStaff && <Tabs value={tab} onChange={setTab} items={[{ key: 'mine', label: 'My payslips' }, { key: 'admin', label: 'Payroll management' }]} />}
    {tab === 'mine' ? <MySlips /> : <PayrollAdmin />}</div>);
}
