import { useState } from 'react';
import { Briefcase, Pencil, Plus, Send, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { designationLabel, fmtDate, fmtDateTime } from '../lib/format.js';
import { Alert, Avatar, Badge, Button, DataState, Empty, FormError, Input, Modal, PageHead, Select, StatusBadge, Tabs, Textarea, useToast } from '../components/ui.jsx';
import Decision from '../components/Decision.jsx';

function JobModal({ job, onClose, onDone }) {
  const toast = useToast(); const rev = useFetch(() => api.get('/api/jobs/reviewers'));
  const f = useForm({ jobCode: job?.jobCode || '', position: job?.position || '', description: job?.description || '', keySkills: job?.keySkills || '', assignedToId: job?.assignedToId || '', status: job?.status || 'Open' }, (v) => ({
    ...(v.jobCode && !/^[A-Za-z0-9_-]{3,30}$/.test(v.jobCode.trim()) && { jobCode: '3-30 letters, digits, hyphen or underscore.' }), ...(!v.position.trim() && { position: 'Position is required.' }), ...(v.position.length > 200 && { position: 'Keep it under 200 characters.' }),
    ...(!v.description.trim() && { description: 'Add a description.' }), ...(!v.keySkills.trim() && { keySkills: 'List the key skills.' }), ...(v.keySkills.length > 1000 && { keySkills: 'Keep it under 1000 characters.' }), ...(!v.assignedToId && { assignedToId: 'Choose who reviews applicants.' }) }));
  const save = f.submit(async (v) => { const b = { jobCode: v.jobCode.trim() || null, position: v.position.trim(), description: v.description.trim(), keySkills: v.keySkills.trim(), assignedToId: Number(v.assignedToId), status: v.status }; job ? await api.put(`/api/jobs/${job.id}`, b) : await api.post('/api/jobs', b); toast.success(job ? 'Job updated.' : 'Job posted.'); onDone(); });
  return (
    <Modal wide title={job ? 'Edit job' : 'Post an internal job'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.busy} onClick={save}>{job ? 'Save changes' : 'Post job'}</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <div className="grid c2"><Input label="Position" required value={f.values.position} onChange={f.set('position')} error={f.errors.position} /><Input label="Job ID" value={f.values.jobCode} onChange={f.set('jobCode')} error={f.errors.jobCode} hint="Optional. Generated automatically if empty (e.g. JOB-2026-0001)." /></div>
        <Textarea label="Description" required value={f.values.description} onChange={f.set('description')} error={f.errors.description} /><Textarea label="Key skills" required value={f.values.keySkills} onChange={f.set('keySkills')} error={f.errors.keySkills} style={{ minHeight: 70 }} hint="Comma separated, e.g. React, SQL, communication" />
        <div className="grid c2"><Select label="Reviewer" required value={f.values.assignedToId} onChange={f.set('assignedToId')} error={f.errors.assignedToId} hint="Only this person sees and decides on applications."><option value="">Choose...</option>{(rev.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName} ({r.designation})</option>)}</Select>
          <Select label="Status" value={f.values.status} onChange={f.set('status')}><option>Open</option><option>Closed</option></Select></div><button type="submit" hidden />
      </form>
    </Modal>
  );
}

function Applicants({ job, onClose, onChanged }) {
  const res = useFetch(() => api.get(`/api/jobs/${job.id}/applications`), [job.id]);
  const decide = (a) => async (accept, remarks) => { await api.post(`/api/jobs/applications/${a.id}/decision`, { accept, remarks: remarks || null }); res.reload({ silent: true }); onChanged(); };
  return (
    <Modal drawer title={`${job.position}: applicants`} desc={job.jobCode} onClose={onClose}>
      <DataState res={res} rows={3} avatar empty={<Empty icon={Users} title="No applications yet" />}>
        {(d) => <div className="stack">{d.map((a) => (
          <div className="card card-pad stack sm" key={a.id} style={{ boxShadow: 'none' }}>
            <div className="row"><Avatar name={a.applicantName} /><div className="grow"><b>{a.applicantName}</b><div className="small muted">{designationLabel(a.applicantDesignation.replace(/\s/g, ''))} · {a.applicantDepartment}</div></div><StatusBadge status={a.status} /></div>
            <div className="small muted">{a.applicantEmail} · applied {fmtDateTime(a.appliedAt)}</div>{a.coverNote && <p style={{ whiteSpace: 'pre-wrap' }}>{a.coverNote}</p>}
            {a.reviewerRemarks && <Alert tone="info">Reviewer remarks: {a.reviewerRemarks}</Alert>}
            {a.canDecide && <Decision subject={`${a.applicantName}'s application`} approveText="Accept" onDecide={decide(a)} />}</div>))}</div>}
      </DataState>
    </Modal>
  );
}

function Detail({ job, me, onClose, onApplied }) {
  const toast = useToast(); const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const apply = async () => { if (note.length > 2000) return setErr('Keep the note under 2000 characters.'); setBusy(true); try { await api.post(`/api/jobs/${job.id}/apply`, { coverNote: note.trim() || null }); toast.success('Application sent.'); onApplied(); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  const canApply = job.status === 'Open' && !job.hasApplied && job.assignedToId !== me;
  return (
    <Modal title={job.position} desc={`${job.jobCode} · reviewer ${job.assignedToName}`} onClose={onClose}>
      <div className="stack"><div className="row wrap" style={{ gap: 8 }}><StatusBadge status={job.status} />{job.myApplicationStatus && <Badge tone="blue">You: {job.myApplicationStatus}</Badge>}<span className="small muted">Posted {fmtDate(job.createdAt)}</span></div>
        <p style={{ whiteSpace: 'pre-wrap' }}>{job.description}</p><div><h4>Key skills</h4><div className="chip-row" style={{ marginTop: 8 }}>{job.keySkills.split(',').map((s) => s.trim()).filter(Boolean).map((s) => <span className="chip" key={s}>{s}</span>)}</div></div>
        {canApply ? (<div className="stack sm"><Textarea label="Cover note" value={note} onChange={(e) => { setNote(e.target.value); setErr(''); }} error={err} hint="Optional. Only the reviewer can read it." style={{ minHeight: 90 }} /><div><Button icon={Send} loading={busy} onClick={apply}>Apply for this job</Button></div></div>)
          : <p className="hint">{job.hasApplied ? 'You have already applied for this job.' : job.assignedToId === me ? 'You review this job, so you cannot apply to it.' : 'This job is closed for applications.'}</p>}</div>
    </Modal>
  );
}

export default function Jobs() {
  useTitle('Internal jobs'); const { user, isStaff } = useAuth(); const [tab, setTab] = useState('jobs'); const [open, setOpen] = useState(null); const [edit, setEdit] = useState(null); const [apps, setApps] = useState(null);
  const res = useFetch(() => api.get('/api/jobs')); const mine = useFetch(() => api.get('/api/jobs/my-applications'));
  const refresh = () => { res.reload({ silent: true }); mine.reload({ silent: true }); };
  const openJob = open && (res.data || []).find((j) => j.id === open);
  return (
    <div className="stack lg"><PageHead title="Internal jobs" sub="Open roles inside the company. Apply for a move.">{isStaff && <Button icon={Plus} onClick={() => setEdit({})}>Post job</Button>}</PageHead>
      <Tabs value={tab} onChange={setTab} items={[{ key: 'jobs', label: 'Positions' }, { key: 'mine', label: 'My applications', count: (mine.data || []).length }]} />
      {tab === 'jobs' && (
        <DataState res={res} rows={4} empty={<div className="card"><Empty icon={Briefcase} title="No open positions" text="Check back soon." /></div>}>
          {(d) => <div className="grid c2">{d.map((j) => (
            <article className="card card-pad stack sm" key={j.id}>
              <div className="row between" style={{ alignItems: 'flex-start' }}><div><h3>{j.position}</h3><div className="small muted mono">{j.jobCode}</div></div><StatusBadge status={j.status} /></div>
              <p className="muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{j.description}</p>
              <div className="chip-row">{j.keySkills.split(',').slice(0, 4).map((s) => s.trim()).filter(Boolean).map((s) => <span className="chip" key={s}>{s}</span>)}</div>
              <div className="row wrap between small muted"><span>Reviewer: {j.assignedToName}</span>{j.myApplicationStatus && <Badge tone="blue">{j.myApplicationStatus}</Badge>}{j.applicantCount != null && <span>{j.applicantCount} applicant{j.applicantCount === 1 ? '' : 's'}</span>}</div>
              <div className="row wrap"><Button size="sm" onClick={() => setOpen(j.id)}>{j.hasApplied ? 'View' : 'View & apply'}</Button>{j.canViewApplicants && <Button size="sm" variant="secondary" icon={Users} onClick={() => setApps(j)}>Applicants</Button>}{j.canEdit && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(j)}>Edit</Button>}</div></article>))}</div>}
        </DataState>)}
      {tab === 'mine' && (<section className="card"><div className="card-head"><h3>My applications</h3></div>
        <DataState res={mine} rows={3} empty={<Empty icon={Briefcase} title="No applications yet" text="Apply to an open position to track it here." />}>
          {(d) => <div className="list">{d.map((a) => (<div className="list-item" key={a.id} style={{ alignItems: 'flex-start' }}><div className="grow"><b>{a.position}</b> <span className="mono small muted">{a.jobCode}</span><div className="small muted">Applied {fmtDateTime(a.appliedAt)}</div>{a.reviewerRemarks && <div className="small" style={{ marginTop: 4 }}>Reviewer: {a.reviewerRemarks}</div>}</div><StatusBadge status={a.status} /></div>))}</div>}
        </DataState></section>)}
      {openJob && <Detail job={openJob} me={user.id} onClose={() => setOpen(null)} onApplied={() => { setOpen(null); refresh(); }} />}
      {edit && <JobModal job={edit.id ? edit : null} onClose={() => setEdit(null)} onDone={() => { setEdit(null); refresh(); }} />}
      {apps && <Applicants job={apps} onClose={() => setApps(null)} onChanged={refresh} />}
    </div>
  );
}
