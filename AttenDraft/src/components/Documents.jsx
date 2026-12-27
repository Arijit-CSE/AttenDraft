import { useRef, useState } from 'react';
import { CheckCircle2, Circle, Eye, FileUp, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch, useForm } from '../lib/hooks.js';
import { docLabel, fmtDateTime } from '../lib/format.js';
import { DOC_RULES, validateDocNumber } from '../lib/validate.js';
import { Badge, Button, DataState, FormError, IconButton, Input, Modal, useConfirm, useToast } from './ui.jsx';

const MAX = 5 * 1024 * 1024;
const DOCUMENT_LENGTHS = { Aadhaar: 12, Pan: 10, VoterId: 10, Passport: 8 };
async function checkPdf(file) {
  if (!file) return '';
  if (!/\.pdf$/i.test(file.name)) return 'Only PDF files are accepted.';
  if (file.size === 0) return 'The file is empty.';
  if (file.size > MAX) return 'The PDF can be at most 5 MB.';
  const head = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
  return head === '%PDF-' ? '' : 'This does not look like a valid PDF file.';
}

function EditModal({ doc, onClose, onDone }) {
  const toast = useToast(); const [file, setFile] = useState(null); const [fileErr, setFileErr] = useState(''); const inp = useRef(null);
  const f = useForm({ number: doc.number || '' }, (v) => { const m = validateDocNumber(doc.type, v.number); return m ? { number: m } : {}; });
  const pick = async (e) => { const x = e.target.files?.[0]; if (!x) return; const bad = await checkPdf(x); setFileErr(bad); setFile(bad ? null : x); if (bad && inp.current) inp.current.value = ''; };
  const save = f.submit(async (v) => {
    const fd = new FormData(); fd.append('Number', v.number.trim().toUpperCase()); if (file) fd.append('File', file);
    await api.form('PUT', `/api/profile-documents/${doc.type}`, fd); toast.success(`${docLabel(doc.type)} saved.`); onDone();
  });
  const [, hint, ph] = DOC_RULES[doc.type];
  return (
    <Modal title={`${docLabel(doc.type)}`} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.busy} onClick={save}>Save</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <Input label="Document number" required value={f.values.number} onChange={f.set('number')} error={f.errors.number} placeholder={ph} hint={`Allowed: ${hint}.`} style={{ textTransform: 'uppercase' }} autoComplete="off" inputMode={doc.type === 'Aadhaar' ? 'numeric' : 'text'} maxLength={DOCUMENT_LENGTHS[doc.type]} />
        <div className="field"><span className="label" style={{ fontWeight: 650, fontSize: '.88rem' }}>Scanned copy (PDF, up to 5 MB)</span>
          <div className="filebox"><FileUp size={18} className="muted" /><div className="grow small truncate">{file ? file.name : doc.hasFile ? `Current: ${doc.fileName}` : 'No file attached'}</div>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>{doc.hasFile || file ? 'Replace' : 'Choose PDF'}<input ref={inp} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={pick} /></label></div>
          {fileErr && <div className="error-text" role="alert">{fileErr}</div>}<span className="hint">Leave empty to keep the existing file and only correct the number.</span></div><button type="submit" hidden />
      </form>
    </Modal>
  );
}

// mode 'mine' = my own checklist (edit/delete); otherwise read-only checklist of employeeId (HR/Admin).
export default function Documents({ employeeId }) {
  const mine = !employeeId; const toast = useToast(); const confirm = useConfirm(); const [edit, setEdit] = useState(null);
  const res = useFetch(() => api.get(mine ? '/api/profile-documents' : `/api/profile-documents/employees/${employeeId}`), [employeeId]);
  const done = (res.data || []).filter((d) => d.id).length;
  const open = (d) => api.openPdf(mine ? `/api/profile-documents/${d.type}/file` : `/api/profile-documents/employees/${employeeId}/${d.type}/file`).catch((x) => toast.error(x.message));
  const del = async (d) => { if (!(await confirm({ title: `Remove ${docLabel(d.type)}?`, message: 'The number and attached PDF will be deleted.', confirmText: 'Remove', danger: true }))) return; try { await api.del(`/api/profile-documents/${d.type}`); toast.success('Document removed.'); res.reload({ silent: true }); } catch (x) { toast.error(x.message); } };
  return (
    <div className="stack">
      {res.data && <div className="stack sm"><div className="row between small"><b>{done} of {res.data.length} documents completed</b><span className="muted">{mine ? 'Needed for HR records' : ''}</span></div><div className="progress"><i style={{ width: `${(done / res.data.length) * 100}%` }} /></div></div>}
      <DataState res={res} rows={7} isEmpty={() => false}>
        {(d) => <div className="list card" style={{ boxShadow: 'none' }}>{d.map((x) => (
          <div className="list-item" key={x.type}>{x.id ? <CheckCircle2 size={20} color="var(--ok)" /> : <Circle size={20} className="muted" />}
            <div className="grow"><b>{x.label || docLabel(x.type)}</b><div className="small muted">{x.id ? <><span className="mono">{x.number}</span>{x.hasFile ? ` · ${x.fileName} · ${(x.fileSize / 1024).toFixed(0)} KB` : ' · no PDF attached'}{x.updatedAt ? ` · updated ${fmtDateTime(x.updatedAt)}` : ''}</> : 'Not provided'}</div></div>
            {x.hasFile && <IconButton icon={Eye} label={`View ${docLabel(x.type)} PDF`} onClick={() => open(x)} />}
            {mine && <><IconButton icon={Pencil} label={`${x.id ? 'Edit' : 'Add'} ${docLabel(x.type)}`} onClick={() => setEdit(x)} />{x.id && <IconButton icon={Trash2} label={`Remove ${docLabel(x.type)}`} onClick={() => del(x)} />}</>}
            {!x.id && !mine && <Badge>Missing</Badge>}</div>))}</div>}
      </DataState>
      {edit && <EditModal doc={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); res.reload({ silent: true }); }} />}
    </div>
  );
}
