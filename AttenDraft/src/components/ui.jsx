import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw, X } from 'lucide-react';
import { fmtDate, TONE, initials, statusText, todayStr } from '../lib/format.js';

/* Buttons */
export function Button({ variant = 'primary', size, loading, to, icon: Icon, children, className = '', block, ...p }) {
  const cls = `btn btn-${variant} ${size ? 'btn-' + size : ''} ${block ? 'btn-block' : ''} ${loading ? 'is-loading' : ''} ${className}`;
  const content = (<>{loading ? <Loader2 size={16} className="spin" /> : Icon ? <Icon size={size === 'sm' ? 15 : 17} /> : null}{children}</>);
  if (to) return <Link to={to} className={cls} {...p}>{content}</Link>;
  return <button type="button" className={cls} disabled={loading || p.disabled} {...p}>{content}</button>;
}
export const IconButton = ({ icon: Icon, label, variant = 'ghost', size = 'sm', ...p }) => (<Button variant={variant} size={size} className="btn-icon" aria-label={label} title={label} {...p}><Icon size={16} /></Button>);

/* Fields */
export function Field({ label, error, hint, required, children, id, className = '' }) {
  const auto = useId(); const fid = id || auto;
  const child = typeof children === 'function' ? children({ id: fid, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? fid + '-e' : undefined }) : children;
  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={fid}>{label}{required && <span className="req" aria-hidden="true">*</span>}</label>}
      {child}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && <div className="error-text" id={fid + '-e'} role="alert"><AlertCircle size={14} style={{ marginTop: 3, flex: 'none' }} />{error}</div>}
    </div>
  );
}
const parseDate = (s) => {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function DatePicker({ label, error, hint, required, className = '', fieldClass, id, value = '', onChange, min, max, disabled, 'aria-label': ariaLabel }) {
  const root = useRef(null); const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parseDate(value) || parseDate(todayStr()));
  const selected = parseDate(value);
  const today = todayStr();
  const openPicker = () => {
    setView(selected || parseDate(min) || parseDate(today));
    setOpen((x) => !x);
  };
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const escape = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const emit = (v) => onChange?.({ target: { value: v } });
  const disabledDate = (s) => (min && s < min) || (max && s > max);
  const month = view.getMonth(), year = view.getFullYear();
  const first = new Date(year, month, 1).getDay();
  const days = Array.from({ length: 42 }, (_, i) => new Date(year, month, i - first + 1));
  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(view);
  return (
    <Field label={label} error={error} hint={hint} required={required} className={fieldClass} id={id}>
      {(a) => (
        <div className="date-picker" ref={root}>
          <div className="date-picker-control">
            <input {...a} className={`input date-picker-input ${className}`} value={value ? fmtDate(value, { day: 'numeric', month: 'short', year: 'numeric' }) : ''} placeholder="dd-mmm-yyyy" readOnly required={required} disabled={disabled} aria-label={ariaLabel || label} aria-haspopup="dialog" onClick={openPicker} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); openPicker(); } }} />
            <button type="button" className="date-picker-icon" aria-label={`Choose ${label || 'date'}`} disabled={disabled} onClick={openPicker}><CalendarDays size={18} /></button>
          </div>
          {open && !disabled && (
            <div className="date-popover" role="dialog" aria-label={`Choose ${label || 'date'}`}>
              <div className="date-popover-head"><button type="button" aria-label="Previous month" onClick={() => setView((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}><ChevronLeft size={18} /></button><b>{monthLabel}</b><button type="button" aria-label="Next month" onClick={() => setView((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}><ChevronRight size={18} /></button></div>
              <div className="date-weekdays">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <span key={d}>{d}</span>)}</div>
              <div className="date-grid">{days.map((d) => {
                const s = isoDate(d); const outside = d.getMonth() !== month;
                return <button type="button" key={s} className={`${outside ? 'outside' : ''} ${s === value ? 'selected' : ''} ${s === today ? 'today' : ''}`} disabled={disabledDate(s)} onClick={() => { emit(s); setOpen(false); }}>{d.getDate()}</button>;
              })}</div>
              <div className="date-popover-foot"><button type="button" onClick={() => emit('')}>Clear</button><button type="button" onClick={() => { emit(today); setOpen(false); }}>Today</button></div>
            </div>
          )}
        </div>
      )}
    </Field>
  );
}
export const Input = ({ label, error, hint, required, className = '', fieldClass, type, ...p }) => type === 'date'
  ? <DatePicker label={label} error={error} hint={hint} required={required} className={className} fieldClass={fieldClass} {...p} />
  : (<Field label={label} error={error} hint={hint} required={required} className={fieldClass}>{(a) => <input className={`input ${className}`} {...a} type={type} {...p} />}</Field>);
export const Textarea = ({ label, error, hint, required, className = '', fieldClass, ...p }) => (<Field label={label} error={error} hint={hint} required={required} className={fieldClass}>{(a) => <textarea className={`textarea ${className}`} {...a} {...p} />}</Field>);
export const Select = ({ label, error, hint, required, children, fieldClass, ...p }) => (<Field label={label} error={error} hint={hint} required={required} className={fieldClass}>{(a) => <select className="select" {...a} {...p}>{children}</select>}</Field>);
export const Switch = ({ checked, onChange, label, disabled }) => (<label className="switch"><input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span className="track" />{label}</label>);
export const FormError = ({ children }) => (children ? <div className="alert" role="alert"><AlertCircle size={17} /><div>{children}</div></div> : null);
export const Alert = ({ tone = '', icon: Icon = AlertCircle, children }) => (<div className={`alert ${tone}`} role={tone ? 'status' : 'alert'}><Icon size={17} /><div>{children}</div></div>);

/* Badges / avatar */
export const Badge = ({ tone = 'neutral', children, icon: Icon }) => <span className={`badge ${tone}`}>{Icon && <Icon size={12} />}{children}</span>;
export const StatusBadge = ({ status }) => <Badge tone={TONE[status] || 'neutral'}>{statusText(status)}</Badge>;
export const Avatar = ({ name, size = 38 }) => <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(name)}</div>;

/* Skeleton */
export const Skeleton = ({ w = '100%', h = 14, r, dark, style }) => <span className={`sk ${dark ? 'dark' : ''}`} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />;
export const SkeletonRows = ({ rows = 4, avatar }) => (
  <div className="list" aria-busy="true" aria-label="Loading">{Array.from({ length: rows }).map((_, i) => (
    <div className="list-item" key={i}>{avatar && <Skeleton w={38} h={38} r="50%" />}<div className="grow stack sm"><Skeleton w={`${50 + ((i * 17) % 35)}%`} h={14} /><Skeleton w="32%" h={11} /></div><Skeleton w={64} h={22} r={99} /></div>))}</div>
);
export const SkeletonTable = ({ rows = 6, cols = 5 }) => (
  <div className="table-wrap" aria-busy="true"><table className="table"><tbody>{Array.from({ length: rows }).map((_, r) => (<tr key={r}>{Array.from({ length: cols }).map((__, c) => (<td key={c} className={c > 2 ? 'hide-sm' : ''}><Skeleton w={`${45 + ((r + c * 9) % 45)}%`} h={13} /></td>))}</tr>))}</tbody></table></div>
);
export const SkeletonStats = ({ n = 4 }) => (<div className={`grid c${n}`} aria-busy="true">{Array.from({ length: n }).map((_, i) => (<div className="card stat" key={i}><Skeleton w="45%" h={13} /><Skeleton w="30%" h={30} style={{ marginTop: 14 }} /></div>))}</div>);
export const SkeletonCards = ({ n = 3, h = 130 }) => (<div className={`grid c${n}`} aria-busy="true">{Array.from({ length: n }).map((_, i) => <Skeleton key={i} h={h} r={14} />)}</div>);

/* Empty / error / data state */
export const Empty = ({ icon: Icon = Inbox, title, text, action }) => (<div className="empty"><div className="ico"><Icon size={26} /></div><h3>{title}</h3>{text && <p>{text}</p>}{action}</div>);
export const ErrorState = ({ error, onRetry, title = 'We could not load this' }) => (<div className="empty err"><div className="ico"><AlertCircle size={26} /></div><h3>{title}</h3><p>{error?.message || 'Something went wrong.'}</p>{onRetry && <Button variant="secondary" icon={RefreshCw} onClick={() => onRetry()}>Try again</Button>}</div>);
// Gives every fetched list the same loading / error / empty behaviour.
export function DataState({ res, skeleton, rows = 4, avatar, empty, isEmpty, children }) {
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  if (res.loading || res.data === null || res.data === undefined) return skeleton || <SkeletonRows rows={rows} avatar={avatar} />;
  const none = isEmpty ? isEmpty(res.data) : Array.isArray(res.data) && res.data.length === 0;
  return none && empty ? empty : children(res.data);
}

/* Modal */
export function Modal({ title, children, footer, onClose, wide, drawer, desc }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement; const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden';
    ref.current?.querySelector('input:not([type=hidden]),select,textarea')?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className={`overlay ${drawer ? 'right' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''} ${drawer ? 'drawer' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head"><div><h3>{title}</h3>{desc && <p className="muted small" style={{ marginTop: 4 }}>{desc}</p>}</div><IconButton icon={X} label="Close" onClick={onClose} /></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* Confirm / prompt dialog. confirm({title,message,danger,confirmText,input:{label,required}}) -> false | true | string */
const ConfirmCtx = createContext(null);
export const useConfirm = () => useContext(ConfirmCtx);
export function ConfirmProvider({ children }) {
  const [st, setSt] = useState(null); const [text, setText] = useState(''); const [err, setErr] = useState('');
  const confirm = useCallback((o) => new Promise((res) => { setText(''); setErr(''); setSt({ ...o, res }); }), []);
  const close = (v) => { st.res(v); setSt(null); };
  const ok = () => {
    if (st.input) { const t = text.trim(); if (st.input.required && !t) return setErr(`${st.input.label} is required.`); if (st.input.max && t.length > st.input.max) return setErr(`Keep it under ${st.input.max} characters.`); close(t); } else close(true);
  };
  return (
    <ConfirmCtx.Provider value={confirm}>{children}
      {st && (
        <Modal title={st.title} onClose={() => close(false)} footer={<><Button variant="secondary" onClick={() => close(false)}>{st.cancelText || 'Cancel'}</Button><Button variant={st.danger ? 'danger' : 'primary'} onClick={ok}>{st.confirmText || 'Confirm'}</Button></>}>
          <div className="stack">{st.message && <p className="muted">{st.message}</p>}
            {st.input && <Textarea label={st.input.label} required={st.input.required} value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} error={err} placeholder={st.input.placeholder} />}</div>
        </Modal>)}
    </ConfirmCtx.Provider>
  );
}

/* Toasts */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]); const remove = (id) => setItems((l) => l.filter((t) => t.id !== id));
  const push = useCallback((message, type = 'success') => { const id = Math.random().toString(36).slice(2); setItems((l) => [...l.slice(-3), { id, message, type }]); setTimeout(() => remove(id), type === 'error' ? 6500 : 3800); }, []);
  const api = useRef({}).current; api.success = (m) => push(m); api.error = (m) => push(m, 'error');
  return (
    <ToastCtx.Provider value={api}>{children}
      <div className="toasts" aria-live="polite">{items.map((t) => (<div key={t.id} className={`toast ${t.type}`} role="status">{t.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}<span>{t.message}</span><button aria-label="Dismiss" onClick={() => remove(t.id)}><X size={16} /></button></div>))}</div>
    </ToastCtx.Provider>
  );
}

/* Misc */
export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize)); if (total <= pageSize) return null;
  return (
    <div className="pager"><span className="muted small">Showing {(page - 1) * pageSize + 1}-{Math.min(total, page * pageSize)} of {total}</span>
      <div className="row" style={{ gap: 6 }}><Button size="sm" variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button><span className="small muted">Page {page} of {pages}</span>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next<ChevronRight size={15} /></Button></div></div>
  );
}
export const PageHead = ({ title, sub, children }) => (<div className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="row wrap">{children}</div>}</div>);
export const Tabs = ({ value, onChange, items }) => (<div className="tabs" role="tablist">{items.filter((i) => i && i.show !== false).map((i) => (<button key={i.key} role="tab" aria-selected={value === i.key} className={`tab ${value === i.key ? 'active' : ''}`} onClick={() => onChange(i.key)}>{i.label}{i.count > 0 && <span className="count">{i.count}</span>}</button>))}</div>);
export const StatCard = ({ icon: Icon, label, value, sub }) => (<div className="card stat"><span className="ico"><Icon size={19} /></span><div className="muted" style={{ fontWeight: 600, paddingRight: 44 }}>{label}</div><div className="val">{value}</div>{sub && <div className="small muted" style={{ marginTop: 6 }}>{sub}</div>}</div>);

// Approval chain: steps = [{ label, state: 'done'|'now'|'bad'|'wait', sub }]
export const ApprovalSteps = ({ steps }) => (<div className="steps">{steps.map((s, i) => (<div key={i} className={`step ${s.state === 'wait' ? '' : s.state}`}><span className="dot">{s.state === 'done' ? '✓' : s.state === 'bad' ? '✕' : i + 1}</span><div><b>{s.label}</b>{s.sub && <div className="sub">{s.sub}</div>}</div></div>))}</div>);
