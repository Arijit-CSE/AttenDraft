import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { designationLabel, fmtDate, toDateOnly } from '../lib/format.js';
import { PHONE, validateBank } from '../lib/validate.js';
import { Alert, Avatar, Badge, Button, ErrorState, FormError, Input, PageHead, Skeleton, Tabs, Textarea, useToast } from '../components/ui.jsx';
import ChangePassword from '../components/ChangePassword.jsx';
import Documents from '../components/Documents.jsx';

function Personal() {
  const toast = useToast(); const res = useFetch(() => api.get('/api/profile/profile'));
  const f = useForm({ phone: '', address: '', dateOfBirth: '' }, (v) => ({ ...(v.phone && !PHONE.test(v.phone.trim()) && { phone: 'Enter a valid phone number.' }), ...(v.dateOfBirth && new Date(v.dateOfBirth) > new Date() && { dateOfBirth: 'Date of birth cannot be in the future.' }), ...(v.address.length > 500 && { address: 'Keep the address under 500 characters.' }) }));
  useEffect(() => { if (res.data) f.setValues({ phone: res.data.phone || '', address: res.data.address || '', dateOfBirth: toDateOnly(res.data.dateOfBirth) }); }, [res.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = f.submit(async (v) => { await api.put('/api/profile/profile', { phone: v.phone.trim() || null, address: v.address.trim() || null, dateOfBirth: v.dateOfBirth || null }); toast.success('Profile updated.'); res.reload({ silent: true }); });
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  return (
    <form className="card card-pad stack" onSubmit={save} noValidate><div><h3>Contact details</h3><p className="muted small">Only you and HR can see these.</p></div>
      {res.loading ? <><Skeleton h={44} r={10} /><Skeleton h={44} r={10} /><Skeleton h={90} r={10} /></> : (<><FormError>{f.formError}</FormError>
        <div className="grid c2"><Input label="Phone" type="tel" value={f.values.phone} onChange={f.set('phone')} error={f.errors.phone} placeholder="+91 98765 43210" /><Input label="Date of birth" type="date" value={f.values.dateOfBirth} onChange={f.set('dateOfBirth')} error={f.errors.dateOfBirth} /></div>
        <Textarea label="Address" value={f.values.address} onChange={f.set('address')} error={f.errors.address} maxLength={500} />
        <div><Button type="submit" loading={f.busy}>Save changes</Button></div></>)}
    </form>
  );
}

function Bank() {
  const toast = useToast(); const res = useFetch(() => api.get('/api/profile/bank').catch((e) => (e.status === 404 ? null : Promise.reject(e))));
  const f = useForm({ accountHolderName: '', bankName: '', accountNumber: '', ifscCode: '', branch: '' }, validateBank);
  useEffect(() => { if (res.data) f.setValues({ accountHolderName: res.data.accountHolderName, bankName: res.data.bankName, accountNumber: res.data.accountNumber, ifscCode: res.data.ifscCode, branch: res.data.branch || '' }); }, [res.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = f.submit(async (v) => { await api.put('/api/profile/bank', { accountHolderName: v.accountHolderName.trim(), bankName: v.bankName.trim(), accountNumber: v.accountNumber.trim(), ifscCode: v.ifscCode.trim().toUpperCase(), branch: v.branch.trim() || null }); toast.success('Bank details saved.'); res.reload({ silent: true }); });
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  return (
    <form className="card card-pad stack" onSubmit={save} noValidate><div><h3>Bank account</h3><p className="muted small">Salary slips need your bank name, account number and Aadhaar. Only the last 4 digits are printed.</p></div>
      {res.loading ? <><Skeleton h={44} r={10} /><Skeleton h={44} r={10} /><Skeleton h={44} r={10} /></> : (<><FormError>{f.formError}</FormError>
        {!res.data && <Alert tone="info">No bank account saved yet.</Alert>}
        <div className="grid c2"><Input label="Account holder name" required value={f.values.accountHolderName} onChange={f.set('accountHolderName')} error={f.errors.accountHolderName} /><Input label="Bank name" required value={f.values.bankName} onChange={f.set('bankName')} error={f.errors.bankName} /></div>
        <div className="grid c2"><Input label="Account number" required inputMode="numeric" value={f.values.accountNumber} onChange={f.set('accountNumber')} error={f.errors.accountNumber} autoComplete="off" /><Input label="IFSC code" required value={f.values.ifscCode} onChange={(e) => f.set('ifscCode')(e.target.value.toUpperCase())} error={f.errors.ifscCode} placeholder="HDFC0001234" maxLength={11} /></div>
        <Input label="Branch" value={f.values.branch} onChange={f.set('branch')} hint="Optional" />
        <div><Button type="submit" loading={f.busy}>Save bank details</Button></div></>)}
    </form>
  );
}

function EmployeeDetails() {
  const { user } = useAuth();
  const res = useFetch(() => api.get('/api/profile/profile'));
  const details = [
    ['Employee ID', user?.id ? `EMP-${String(user.id).padStart(4, '0')}` : '-'],
    ['Full name', user?.fullName || '-'],
    ['Email', user?.email || '-'],
    ['Role', user?.role || '-'],
    ['Designation', designationLabel(user?.designation) || '-'],
    ['Department', user?.department || '-'],
    ['Reports to', user?.managerName || '-'],
    ['Joined', user?.joinDate ? fmtDate(user.joinDate) : '-'],
    ['Phone', res.data?.phone || '-'],
    ['Date of birth', res.data?.dateOfBirth ? fmtDate(toDateOnly(res.data.dateOfBirth)) : '-'],
    ['Address', res.data?.address || '-'],
  ];
  return (
    <aside className="card profile-details">
      <div className="card-head"><h3>Employee details</h3></div>
      <div className="card-pad">
        {res.loading ? <><Skeleton h={22} r={6} /><Skeleton h={22} r={6} /><Skeleton h={22} r={6} /></> :
          <dl className="kv profile-kv">{details.map(([label, value]) => <div key={label} className="profile-detail"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      </div>
    </aside>
  );
}

export default function Profile() {
  useTitle('My profile'); const { user } = useAuth(); const [sp, setSp] = useSearchParams(); const tab = sp.get('tab') || 'personal';
  return (
    <div className="stack lg">
      <PageHead title="My profile" sub="Keep your details current. HR uses them for payroll and records." />
      <section className="card card-pad row wrap" style={{ gap: 18 }}><Avatar name={user?.fullName} size={64} />
        <div className="grow"><h2>{user?.fullName}</h2><div className="muted">{user?.email}</div></div>
        <div className="row wrap"><Badge tone="peach">{designationLabel(user?.designation)}</Badge><Badge>{user?.department}</Badge><Badge tone={user?.role === 'Employee' ? 'neutral' : 'blue'}>{user?.role}</Badge>{user?.managerName && <Badge>Reports to {user.managerName}</Badge>}{user?.joinDate && <Badge>Joined {fmtDate(user.joinDate)}</Badge>}</div></section>
      <Tabs value={tab} onChange={(t) => setSp({ tab: t }, { replace: true })} items={[{ key: 'personal', label: 'Personal' }, { key: 'bank', label: 'Bank' }, { key: 'documents', label: 'Documents' }, { key: 'security', label: 'Security' }]} />
      <div className="profile-layout">
        <div className="profile-content">
          {tab === 'personal' && <Personal />}{tab === 'bank' && <Bank />}
          {tab === 'documents' && <section className="card card-pad stack"><div><h3>Identity & education documents</h3><p className="muted small">Add the number for each document, and attach a PDF scan (max 5 MB).</p></div><Documents /></section>}
          {tab === 'security' && <section className="card card-pad stack"><div><h3>Change password</h3></div><ChangePassword /></section>}
        </div>
        <EmployeeDetails />
      </div>
    </div>
  );
}
