import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { fmtDate, MONTHS, todayStr } from '../lib/format.js';
import { Alert, Badge, Button, DataState, Empty, FormError, IconButton, Input, Modal, PageHead, Select, Textarea, useConfirm, useToast } from '../components/ui.jsx';

function HolidayModal({ item, states, onClose, onDone }) {
  const toast = useToast(); const year = new Date().getFullYear();
  const f = useForm({ name: item?.name || '', date: item?.date || '', stateCode: item?.stateCode || 'ALL', description: item?.description || '' }, (v) => ({ ...(!v.name.trim() && { name: 'Holiday name is required.' }), ...(v.name.length > 200 && { name: 'Keep the name under 200 characters.' }), ...(!v.date && { date: 'Pick the date.' }) }));
  const save = f.submit(async (v) => { const b = { name: v.name.trim(), date: v.date, stateCode: v.stateCode, description: v.description.trim() || null }; item ? await api.put(`/api/holidays/${item.id}`, b) : await api.post('/api/holidays', b); toast.success(item ? 'Holiday updated.' : 'Holiday added.'); onDone(); });
  return (
    <Modal title={item ? 'Edit holiday' : 'Add holiday'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={f.busy} onClick={save}>{item ? 'Save changes' : 'Add holiday'}</Button></>}>
      <form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
        <Input label="Name" required value={f.values.name} onChange={f.set('name')} error={f.errors.name} placeholder="e.g. Durga Puja" />
        <div className="grid c2"><Input label="Date" type="date" required value={f.values.date} onChange={f.set('date')} error={f.errors.date} />
          <Select label="Applies to" value={f.values.stateCode} onChange={f.set('stateCode')}><option value="ALL">All India (National)</option>{states.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</Select></div>
        <Textarea label="Description" value={f.values.description} onChange={f.set('description')} style={{ minHeight: 70 }} hint="Optional" /><button type="submit" hidden /></form>
    </Modal>
  );
}

function HolidayCalendar({ year, holidays, onYearChange }) {
  const [month, setMonth] = useState(new Date().getMonth());
  const step = (change) => {
    let nextMonth = month + change;
    let nextYear = year;
    if (nextMonth < 0) { nextMonth = 11; nextYear--; }
    if (nextMonth > 11) { nextMonth = 0; nextYear++; }
    setMonth(nextMonth);
    onYearChange(nextYear);
  };
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const today = todayStr();
  const byDate = holidays.reduce((result, holiday) => {
    const date = holiday.date.slice(0, 10);
    (result[date] ||= []).push(holiday);
    return result;
  }, {});
  const iso = (day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return (
    <section className="card">
      <div className="card-head">
        <div><h3>Monthly calendar</h3><p className="muted small">National and state holidays for the selected year.</p></div>
        <div className="row" style={{ gap: 6 }}>
          <IconButton icon={ChevronLeft} label="Previous month" variant="secondary" onClick={() => step(-1)} />
          <b style={{ minWidth: 130, textAlign: 'center' }}>{MONTHS[month]} {year}</b>
          <IconButton icon={ChevronRight} label="Next month" variant="secondary" onClick={() => step(1)} />
        </div>
      </div>
      <div className="card-pad">
        <div className="cal" role="grid" aria-label={`${MONTHS[month]} ${year}`}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="cal-h">{day}</div>)}
          {Array.from({ length: lead }).map((_, index) => <div key={`lead-${index}`} className="cal-c off" />)}
          {Array.from({ length: days }).map((_, index) => {
            const day = index + 1;
            const date = iso(day);
            const events = byDate[date] || [];
            return (
              <div key={date} className={`cal-c ${date === today ? 'today' : ''} ${events.length ? 'holiday' : ''}`}>
                <span className="cal-d">{day}</span>
                {events.slice(0, 2).map((holiday) => <span key={holiday.id} className="cal-e" title={holiday.name}>{holiday.name}</span>)}
                {events.length > 2 && <span className="small muted">+{events.length - 2} more</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function Holidays() {
  useTitle('Holidays'); const { isStaff } = useAuth(); const toast = useToast(); const confirm = useConfirm();
  const [year, setYear] = useState(new Date().getFullYear()); const [state, setState] = useState(''); const [modal, setModal] = useState(null);
  const states = useFetch(() => api.get('/api/holidays/states'));
  const res = useFetch(() => api.get(`/api/holidays${qs({ year, state })}`), [year, state]);
  const del = async (h) => { if (!(await confirm({ title: `Delete "${h.name}"?`, message: 'Holidays that already produced comp-off days cannot be deleted.', confirmText: 'Delete', danger: true }))) return; try { await api.del(`/api/holidays/${h.id}`); toast.success('Holiday deleted.'); res.reload({ silent: true }); } catch (x) { toast.error(x.message); } };
  const byMonth = (list) => MONTHS.map((m, i) => [m, list.filter((h) => Number(h.date.slice(5, 7)) === i + 1)]).filter(([, l]) => l.length);
  return (
    <div className="stack lg">
      <PageHead title="Holiday calendar" sub={isStaff ? 'Manage national and state-wise holidays.' : 'Read-only calendar for your state.'}>{isStaff && <Button icon={Plus} onClick={() => setModal({})}>Add holiday</Button>}</PageHead>
      <div className="row wrap">
        <div className="row" style={{ gap: 6 }}><IconButton icon={ChevronLeft} label="Previous year" variant="secondary" onClick={() => setYear(year - 1)} /><b style={{ minWidth: 52, textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>{year}</b><IconButton icon={ChevronRight} label="Next year" variant="secondary" onClick={() => setYear(year + 1)} /></div>
        {isStaff && <select className="select state-filter" aria-label="State filter" value={state} onChange={(e) => setState(e.target.value)}><option value="">All states</option><option value="ALL">All India only</option>{(states.data || []).map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</select>}
        {res.data && !isStaff && <Badge tone="peach">{res.data.stateName || 'National holidays'}</Badge>}
      </div>
      {res.data?.stateMissing && <Alert tone="warn">No state is saved on your profile, so only national holidays are shown. Ask HR to add your state.</Alert>}
      <DataState res={res} rows={5} isEmpty={(d) => d.holidays.length === 0} empty={<div className="card"><Empty icon={CalendarDays} title={`No holidays in ${year}`} text={isStaff ? 'Add the first holiday for this year.' : 'Nothing has been published for this year yet.'} /></div>}>
        {(d) => <div className="stack"><HolidayCalendar year={year} holidays={d.holidays} onYearChange={setYear} />{byMonth(d.holidays).map(([m, list]) => (
          <section className="card" key={m}><div className="card-head"><h3>{m}</h3><span className="muted small">{list.length} {list.length === 1 ? 'holiday' : 'holidays'}</span></div>
            <div className="list">{list.map((h) => (<div className="list-item" key={h.id}>
              <div className="badge peach" style={{ minWidth: 60, justifyContent: 'center', padding: '6px 0', fontSize: '.85rem' }}>{fmtDate(h.date, { day: 'numeric', month: 'short' })}</div>
              <div className="grow"><b>{h.name}</b><div className="small muted">{h.dayOfWeek}{h.description ? ` · ${h.description}` : ''}</div></div>
              <Badge tone={h.isNational ? 'blue' : 'neutral'}>{h.isNational ? 'National' : h.stateName}</Badge>
              {isStaff && <div className="row" style={{ gap: 2 }}><IconButton icon={Pencil} label={`Edit ${h.name}`} onClick={() => setModal(h)} /><IconButton icon={Trash2} label={`Delete ${h.name}`} onClick={() => del(h)} /></div>}</div>))}</div></section>))}</div>}
      </DataState>
      {modal && <HolidayModal item={modal.id ? modal : null} states={states.data || []} onClose={() => setModal(null)} onDone={() => { setModal(null); res.reload({ silent: true }); }} />}
    </div>
  );
}
