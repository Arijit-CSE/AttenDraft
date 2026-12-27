import { useEffect, useState } from 'react';
import { AlertTriangle, Headset, MessageSquarePlus, Plus, RotateCcw, Send, CheckCheck } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { markRead } from '../lib/readState.js';
import { fmtDateTime, label, PRIORITIES, TICKET_CATEGORIES, TONE, timeAgo } from '../lib/format.js';
import { Alert, Badge, Button, DataState, Empty, FormError, Input, Modal, PageHead, Select, Skeleton, SkeletonRows, SkeletonStats, StatCard, StatusBadge, Switch, Tabs, Textarea, useConfirm, useToast } from '../components/ui.jsx';

const Prio = ({ p }) => <Badge tone={TONE[p]}>{p}</Badge>;

function NewTicket({ onClose, onDone }) {
  const toast = useToast();
  const f = useForm({ title: '', category: 'Other', priority: 'Medium', description: '' }, (v) => ({ ...(!v.title.trim() && { title: 'Give the ticket a short title.' }), ...(v.title.length > 200 && { title: 'Keep the title under 200 characters.' }), ...(!v.description.trim() && { description: 'Describe the problem.' }), ...(v.description.length > 2000 && { description: 'Keep the description under 2000 characters.' }) }));
  const save = f.submit(async (v) => { const t = await api.post('/api/helpdesk', { title: v.title.trim(), category: v.category, priority: v.priority, description: v.description.trim() }); toast.success(`Ticket ${t.ticketNumber} raised.`); onDone(t); });
  return (
    <Modal title="Raise a ticket" desc="HR replies in business hours. Priority sets the response target." onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Send} loading={f.busy} onClick={save}>Submit ticket</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <Input label="Title" required value={f.values.title} onChange={f.set('title')} error={f.errors.title} maxLength={200} />
        <div className="grid c2"><Select label="Category" value={f.values.category} onChange={f.set('category')}>{TICKET_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
          <Select label="Priority" value={f.values.priority} onChange={f.set('priority')} hint="High: 8 business hours · Medium: 2 days · Low: 5 days">{PRIORITIES.map((c) => <option key={c}>{c}</option>)}</Select></div>
        <Textarea label="Description" required value={f.values.description} onChange={f.set('description')} error={f.errors.description} maxLength={2000} style={{ minHeight: 120 }} /><button type="submit" hidden />
      </form>
    </Modal>
  );
}

function Sla({ s }) {
  const pct = Math.min(100, s.slaUsedPercentage);
  return (
    <div className="stack sm card card-pad" style={{ boxShadow: 'none', background: s.isBreached ? 'var(--bad-bg)' : 'var(--peach-3)' }}>
      <div className="row between"><b>Service level (business time)</b>{s.isBreached ? <Badge tone="red" icon={AlertTriangle}>Breached by {s.breachText}</Badge> : <Badge tone="green">Within SLA</Badge>}</div>
      <div className="progress"><i style={{ width: `${pct}%`, background: s.isBreached ? 'var(--bad)' : undefined }} /></div>
      <div className="row wrap small" style={{ gap: 16 }}><span>Target <b>{s.slaText}</b></span><span>Elapsed <b>{s.elapsedText}</b></span><span>{Math.round(s.slaUsedPercentage)}% used</span><span className="muted">Due {fmtDateTime(s.slaDueAt)}</span></div>
    </div>
  );
}

function Detail({ id, onClose, onChanged }) {
  const { user, isStaff } = useAuth(); const toast = useToast(); const confirm = useConfirm(); const res = useFetch(() => api.get(`/api/helpdesk/${id}`), [id]); const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  const t = res.data; const mine = t?.raisedById === user.id;
  const run = async (kind, path, body) => { setBusy(kind); try { const r = await api.post(`/api/helpdesk/${id}/${path}`, body); res.setData(r); onChanged(); return true; } catch (x) { toast.error(x.message); return false; } finally { setBusy(''); } };
  const comment = async () => { const m = msg.trim(); if (!m) return setErr('Write a message first.'); if (m.length > 2000) return setErr('Keep it under 2000 characters.'); if (await run('comment', 'comment', { remarks: m })) { setMsg(''); setErr(''); } };
  const close = async () => { const r = await confirm({ title: 'Close this ticket?', message: 'Add the solution so the requester knows what was done. They can reopen within 7 days.', confirmText: 'Close ticket', input: { label: 'Closing remarks (solution)', required: true, max: 2000 } }); if (r !== false && await run('close', 'close', { remarks: r })) toast.success('Ticket closed.'); };
  const reopen = async () => { const r = await confirm({ title: 'Reopen this ticket?', confirmText: 'Reopen', input: { label: 'Why are you reopening it?', required: true, max: 2000 } }); if (r !== false && await run('reopen', 'reopen', { remarks: r })) toast.success('Ticket reopened.'); };
  return (
    <Modal drawer title={t ? t.ticketNumber : 'Ticket'} desc={t?.title} onClose={onClose}>
      {res.error ? <Alert>{res.error.message}</Alert> : !t ? <div className="stack"><Skeleton h={20} w="60%" /><Skeleton h={80} r={12} /><Skeleton h={120} r={12} /></div> : (
        <div className="stack">
          <div className="row wrap" style={{ gap: 8 }}><StatusBadge status={t.status} /><Prio p={t.priority} /><Badge>{t.category}</Badge>{t.reopenCount > 0 && <Badge tone="amber">Reopened ×{t.reopenCount}</Badge>}</div>
          <dl className="kv"><dt>Raised by</dt><dd>{t.raisedByName}{t.department ? ` · ${t.department}` : ''}</dd><dt>Raised</dt><dd>{fmtDateTime(t.createdAt)}</dd><dt>Assigned to</dt><dd>{t.assignedToName || 'Unassigned'}</dd>{t.closedAt && <><dt>Closed</dt><dd>{fmtDateTime(t.closedAt)} by {t.closedByName}</dd></>}</dl>
          {isStaff && t.sla && <Sla s={t.sla} />}
          <h4>Conversation</h4>
          <div className="convo">{t.events.map((e) => (<div key={e.id} className={`msg ${e.authorId !== t.raisedById ? 'staff' : ''}`}><div className="who"><b>{e.authorName} · {label(e.type)}</b><span>{fmtDateTime(e.createdAt)}</span></div><p>{e.remarks}</p></div>))}</div>
          {t.status === 'Closed' ? (
            <div className="stack sm">{mine && (t.canReopen ? <Button variant="secondary" icon={RotateCcw} loading={busy === 'reopen'} onClick={reopen}>Reopen ticket</Button> : <p className="hint">The 7-day reopen window has passed. Please raise a new ticket.</p>)}{mine && t.canReopen && t.reopenAllowedUntil && <p className="hint">You can reopen until {fmtDateTime(t.reopenAllowedUntil)}.</p>}</div>
          ) : (
            <div className="stack sm"><Textarea label="Add a reply" value={msg} onChange={(e) => { setMsg(e.target.value); setErr(''); }} error={err} style={{ minHeight: 80 }} />
              <div className="row wrap"><Button icon={MessageSquarePlus} loading={busy === 'comment'} onClick={comment}>Send reply</Button>
                {isStaff && !mine && <Button variant="ok" icon={CheckCheck} loading={busy === 'close'} onClick={close}>Close with solution</Button>}</div>
              {isStaff && mine && <p className="hint">You cannot close a ticket you raised yourself.</p>}</div>)}
        </div>)}
    </Modal>
  );
}

function Mine({ onOpen, tick }) {
  const { user } = useAuth(); const res = useFetch(() => api.get('/api/helpdesk/my'), [tick]);
  useEffect(() => {
    if (Array.isArray(res.data)) markRead(user?.id, 'helpdesk', res.data.map((t) => t.id));
  }, [res.data, user?.id]);
  return (
    <DataState res={res} rows={5} empty={<Empty icon={Headset} title="No tickets yet" text="Raise a ticket to ask HR for help." />}>
      {(d) => <div className="list">{d.map((t) => (<button key={t.id} className="list-item" onClick={() => onOpen(t.id)}><div className="grow"><div className="row" style={{ gap: 8 }}><span className="mono muted">{t.ticketNumber}</span><b className="truncate">{t.title}</b></div><div className="small muted">{t.category} · raised {timeAgo(t.createdAt)}{t.assignedToName ? ` · with ${t.assignedToName}` : ''}</div></div><Prio p={t.priority} /><StatusBadge status={t.status} /></button>))}</div>}
    </DataState>
  );
}

function AllTickets({ onOpen, tick }) {
  const { user } = useAuth();
  const [f, setF] = useState({ status: '', priority: '', category: '', breachedOnly: false });
  const sum = useFetch(() => api.get('/api/helpdesk/summary'), [tick]); const res = useFetch(() => api.get(`/api/helpdesk${qs({ ...f, breachedOnly: f.breachedOnly || '' })}`), [f, tick]);
  useEffect(() => {
    if (Array.isArray(res.data)) markRead(user?.id, 'helpdesk', res.data.map((t) => t.id));
  }, [res.data, user?.id]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e });
  return (
    <div className="stack lg">
      {sum.loading ? <SkeletonStats n={4} /> : sum.data && (<div className="grid c4"><StatCard icon={Headset} label="Active" value={sum.data.active} sub={`${sum.data.highActive} high · ${sum.data.mediumActive} medium · ${sum.data.lowActive} low`} /><StatCard icon={AlertTriangle} label="SLA breached" value={sum.data.breached} /><StatCard icon={CheckCheck} label="Closed" value={sum.data.closed} /></div>)}
      <section className="card"><div className="card-head"><h3>All tickets</h3><div className="row wrap">
        <select className="select" style={{ width: 'auto' }} aria-label="Status" value={f.status} onChange={set('status')}><option value="">Any status</option>{['Open', 'InProgress', 'Closed', 'Reopened'].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <select className="select" style={{ width: 'auto' }} aria-label="Priority" value={f.priority} onChange={set('priority')}><option value="">Any priority</option>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="select" style={{ width: 'auto' }} aria-label="Category" value={f.category} onChange={set('category')}><option value="">Any category</option>{TICKET_CATEGORIES.map((s) => <option key={s}>{s}</option>)}</select>
        <Switch checked={f.breachedOnly} onChange={set('breachedOnly')} label="Breached only" /></div></div>
        <DataState res={res} rows={6} empty={<Empty icon={Headset} title="No tickets match" />}>
          {(d) => (<div className="table-wrap"><table className="table"><thead><tr><th>Ticket</th><th className="hide-sm">Raised by</th><th>Priority</th><th>Status</th><th className="hide-sm" style={{ minWidth: 130 }}>SLA</th></tr></thead>
            <tbody>{d.map((t) => (<tr key={t.id} className="click" tabIndex={0} onClick={() => onOpen(t.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(t.id)}><td><span className="mono muted">{t.ticketNumber}</span> <b>{t.title}</b><div className="small muted">{t.category}</div></td><td className="hide-sm">{t.raisedByName}</td><td><Prio p={t.priority} /></td><td><StatusBadge status={t.status} /></td>
              <td className="hide-sm">{t.sla && t.status !== 'Closed' ? (<div className="stack sm" style={{ gap: 4 }}><div className="progress"><i style={{ width: `${Math.min(100, t.sla.slaUsedPercentage)}%`, background: t.sla.isBreached ? 'var(--bad)' : undefined }} /></div><span className={`small ${t.sla.isBreached ? '' : 'muted'}`} style={t.sla.isBreached ? { color: 'var(--bad)', fontWeight: 650 } : undefined}>{t.sla.isBreached ? `Breached ${t.sla.breachText}` : `${t.sla.elapsedText} / ${t.sla.slaText}`}</span></div>) : <span className="muted small">-</span>}</td></tr>))}</tbody></table></div>)}
        </DataState></section>
    </div>
  );
}

export default function HelpDesk() {
  useTitle('HR help desk'); const { isStaff } = useAuth(); const [tab, setTab] = useState(isStaff ? 'all' : 'my'); const [open, setOpen] = useState(null); const [raise, setRaise] = useState(false); const [tick, setTick] = useState(0); const bump = () => setTick((t) => t + 1);
  return (
    <div className="stack lg"><PageHead title="HR help desk" sub="Ask HR for help and follow every reply."><Button icon={Plus} onClick={() => setRaise(true)}>Raise ticket</Button></PageHead>
      {isStaff && <Tabs value={tab} onChange={setTab} items={[{ key: 'all', label: 'All tickets' }, { key: 'my', label: 'My tickets' }]} />}
      {tab === 'all' && isStaff ? <AllTickets onOpen={setOpen} tick={tick} /> : <section className="card"><div className="card-head"><h3>My tickets</h3></div><Mine onOpen={setOpen} tick={tick} /></section>}
      {raise && <NewTicket onClose={() => setRaise(false)} onDone={(t) => { setRaise(false); bump(); setOpen(t.id); }} />}
      {open && <Detail id={open} onClose={() => setOpen(null)} onChanged={bump} />}
    </div>
  );
}
