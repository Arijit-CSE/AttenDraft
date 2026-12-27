import { useEffect, useState } from 'react';
import { BellRing, Megaphone, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { markRead } from '../lib/readState.js';
import { fmtDateTime, timeAgo } from '../lib/format.js';
import { Badge, Button, DataState, Empty, FormError, IconButton, Input, Modal, PageHead, Select, Textarea, useConfirm, useToast } from '../components/ui.jsx';

function Publish({ onClose, onDone }) {
  const toast = useToast();
  const f = useForm({ title: '', message: '', targetRole: '' }, (v) => ({ ...(!v.title.trim() && { title: 'Add a title.' }), ...(!v.message.trim() && { message: 'Write the message.' }) }));
  const save = f.submit(async (v) => { await api.post('/api/notifications', { title: v.title.trim(), message: v.message.trim(), targetRole: v.targetRole || null }); toast.success('Announcement published.'); onDone(); });
  return (
    <Modal title="New announcement" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Megaphone} loading={f.busy} onClick={save}>Publish</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <Input label="Title" required value={f.values.title} onChange={f.set('title')} error={f.errors.title} /><Textarea label="Message" required value={f.values.message} onChange={f.set('message')} error={f.errors.message} />
        <Select label="Audience" value={f.values.targetRole} onChange={f.set('targetRole')}><option value="">Everyone</option><option value="Employee">Employees only</option><option value="HR">HR only</option><option value="Admin">Admins only</option></Select><button type="submit" hidden /></form>
    </Modal>
  );
}

export default function Announcements() {
  useTitle('Announcements'); const { user, isStaff } = useAuth(); const toast = useToast(); const confirm = useConfirm(); const res = useFetch(() => api.get('/api/notifications')); const [modal, setModal] = useState(false);
  useEffect(() => {
    if (Array.isArray(res.data)) markRead(user?.id, 'announcements', res.data.map((n) => n.id));
  }, [res.data, user?.id]);
  const del = async (n) => { if (!(await confirm({ title: 'Delete this announcement?', message: 'It disappears for everyone.', confirmText: 'Delete', danger: true }))) return; try { await api.del(`/api/notifications/${n.id}`); toast.success('Announcement deleted.'); res.reload({ silent: true }); } catch (x) { toast.error(x.message); } };
  return (
    <div className="stack lg"><PageHead title="Announcements" sub="Company news, policy updates and system notices.">{isStaff && <Button icon={Megaphone} onClick={() => setModal(true)}>New announcement</Button>}</PageHead>
      <DataState res={res} rows={5} empty={<div className="card"><Empty icon={BellRing} title="No announcements" text="You are all caught up." /></div>}>
        {(d) => <div className="stack">{d.map((n) => (<article className="card card-pad stack sm" key={n.id}><div className="row between" style={{ alignItems: 'flex-start' }}><div><h3>{n.title}</h3><div className="small muted">{n.createdByName} · <span title={fmtDateTime(n.createdAt)}>{timeAgo(n.createdAt)}</span></div></div>
          <div className="row">{n.targetRole && <Badge tone="blue">{n.targetRole} only</Badge>}{isStaff && <IconButton icon={Trash2} label={`Delete ${n.title}`} onClick={() => del(n)} />}</div></div><p style={{ whiteSpace: 'pre-wrap' }}>{n.message}</p></article>))}</div>}
      </DataState>
      {modal && <Publish onClose={() => setModal(false)} onDone={() => { setModal(false); res.reload({ silent: true }); }} />}
    </div>
  );
}
