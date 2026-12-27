import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useDebounced, useFetch, useForm, useTitle } from '../lib/hooks.js';
import { fmtDate, GUIDE_CATEGORIES, guideLabel } from '../lib/format.js';
import { validateUrl } from '../lib/validate.js';
import { Badge, Button, DataState, Empty, FormError, IconButton, Input, Modal, PageHead, Select, Switch, Textarea, useConfirm, useToast } from '../components/ui.jsx';

function ItemModal({ item, onClose, onDone }) {
  const toast = useToast();
  const f = useForm({ title: item?.title || '', category: item?.category || 'CompanyPolicy', summary: item?.summary || '', content: item?.content || '', url: item?.url || '', provider: item?.provider || '', effectiveDate: item?.effectiveDate || '', isPinned: item?.isPinned || false }, (v) => {
    const e = {}; if (!v.title.trim()) e.title = 'Add a title.'; else if (v.title.length > 200) e.title = 'Title can\'t exceed 200 characters.';
    if (v.summary.length > 500) e.summary = 'Summary can\'t exceed 500 characters.'; if (!v.content.trim()) e.content = 'Add the content.'; else if (v.content.length > 20000) e.content = 'Content can\'t exceed 20,000 characters.';
    if (v.provider.length > 100) e.provider = 'Provider can\'t exceed 100 characters.';
    if (v.category === 'Course') { if (!v.url.trim() || !validateUrl(v.url.trim())) e.url = 'A course needs a valid http(s) link.'; if (!v.provider.trim()) e.provider = 'A course needs a provider (e.g. Udemy, Coursera).'; } else if (v.url.trim() && !validateUrl(v.url.trim())) e.url = 'Enter a valid http(s) link.';
    return e;
  });
  const save = f.submit(async (v) => { const b = { title: v.title.trim(), category: v.category, summary: v.summary.trim() || null, content: v.content.trim(), url: v.url.trim() || null, provider: v.provider.trim() || null, effectiveDate: v.effectiveDate || null, isPinned: v.isPinned }; item ? await api.put(`/api/guidance/${item.id}`, b) : await api.post('/api/guidance', b); toast.success(item ? 'Item updated.' : 'Item published.'); onDone(); });
  const course = f.values.category === 'Course';
  return (
    <Modal wide title={item ? 'Edit item' : 'New guidance item'} desc={['PolicyUpdate', 'PortalUpdate'].includes(f.values.category) && !item ? 'Publishing a policy or portal update notifies everyone.' : undefined} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.busy} onClick={save}>{item ? 'Save changes' : 'Publish'}</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <div className="grid c2"><Input label="Title" required value={f.values.title} onChange={f.set('title')} error={f.errors.title} /><Select label="Category" value={f.values.category} onChange={f.set('category')}>{GUIDE_CATEGORIES.map((c) => <option key={c} value={c}>{guideLabel(c)}</option>)}</Select></div>
        <Textarea label="Summary" value={f.values.summary} onChange={f.set('summary')} error={f.errors.summary} style={{ minHeight: 64 }} hint="Optional short description shown in the list." />
        <Textarea label="Content" required value={f.values.content} onChange={f.set('content')} error={f.errors.content} style={{ minHeight: 150 }} />
        <div className="grid c2"><Input label={course ? 'Course link' : 'Link'} required={course} type="url" value={f.values.url} onChange={f.set('url')} error={f.errors.url} placeholder="https://" /><Input label="Provider" required={course} value={f.values.provider} onChange={f.set('provider')} error={f.errors.provider} placeholder="Udemy, Coursera, LinkedIn Learning" /></div>
        <div className="row wrap between"><Input label="Effective date" type="date" value={f.values.effectiveDate} onChange={f.set('effectiveDate')} fieldClass="grow" /><Switch checked={f.values.isPinned} onChange={f.set('isPinned')} label="Pin to top" /></div><button type="submit" hidden />
      </form>
    </Modal>
  );
}

export default function Guidance() {
  useTitle('Guidance centre'); const { isStaff } = useAuth(); const toast = useToast(); const confirm = useConfirm();
  const [cat, setCat] = useState(''); const [q, setQ] = useState(''); const dq = useDebounced(q); const [view, setView] = useState(null); const [edit, setEdit] = useState(null);
  const res = useFetch(() => api.get(`/api/guidance${qs({ category: cat, search: dq })}`), [cat, dq]);
  const del = async (g) => { if (!(await confirm({ title: `Delete "${g.title}"?`, confirmText: 'Delete', danger: true }))) return; try { await api.del(`/api/guidance/${g.id}`); toast.success('Item deleted.'); setView(null); res.reload({ silent: true }); } catch (x) { toast.error(x.message); } };
  const sorted = (d) => [...d].sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
  return (
    <div className="stack lg"><PageHead title="Guidance centre" sub="Portal how-tos, company policies, updates and learning courses.">{isStaff && <Button icon={Plus} onClick={() => setEdit({})}>New item</Button>}</PageHead>
      <div className="stack sm"><div style={{ position: 'relative', maxWidth: 460 }}><Search size={17} style={{ position: 'absolute', left: 13, top: 13, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Search guidance" aria-label="Search guidance" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="seg" role="group" aria-label="Category"><button aria-pressed={!cat} onClick={() => setCat('')}>All</button>{GUIDE_CATEGORIES.map((c) => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{guideLabel(c)}</button>)}</div></div>
      <DataState res={res} rows={5} empty={<div className="card"><Empty icon={BookOpen} title="Nothing found" text={dq || cat ? 'Try a different search or category.' : 'No guidance has been published yet.'} /></div>}>
        {(d) => <div className="grid c2">{sorted(d).map((g) => (
          <article className="card card-pad stack sm" key={g.id}><div className="row between"><Badge tone={g.category === 'Course' ? 'blue' : g.category.endsWith('Update') ? 'amber' : 'peach'}>{guideLabel(g.category)}</Badge>{g.isPinned && <Badge icon={Pin}>Pinned</Badge>}</div>
            <h3>{g.title}</h3><p className="muted" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{g.summary || g.content}</p>
            <div className="row wrap between small muted"><span>{g.provider ? `${g.provider} · ` : ''}{g.effectiveDate ? `Effective ${fmtDate(g.effectiveDate)}` : `Updated ${fmtDate(g.updatedAt || g.createdAt)}`}</span><Button size="sm" variant="secondary" onClick={() => setView(g)}>Read</Button></div></article>))}</div>}
      </DataState>
      {view && (<Modal wide title={view.title} desc={`${guideLabel(view.category)} · by ${view.createdByName}`} onClose={() => setView(null)} footer={<>{isStaff && <><IconButton icon={Trash2} label="Delete item" variant="danger-ghost" onClick={() => del(view)} /><Button variant="secondary" icon={Pencil} onClick={() => { setEdit(view); setView(null); }}>Edit</Button></>}<Button onClick={() => setView(null)}>Close</Button></>}>
        <div className="stack">{view.url && <a className="btn btn-primary" style={{ alignSelf: 'flex-start' }} href={view.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />Open {view.provider || 'link'}</a>}<div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{view.content}</div></div></Modal>)}
      {edit && <ItemModal item={edit.id ? edit : null} onClose={() => setEdit(null)} onDone={() => { setEdit(null); res.reload({ silent: true }); }} />}
    </div>
  );
}
