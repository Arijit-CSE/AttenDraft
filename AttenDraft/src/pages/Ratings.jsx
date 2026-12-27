import { useEffect, useState } from 'react';
import { Medal, Star } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useForm, useTitle } from '../lib/hooks.js';
import { markRead } from '../lib/readState.js';
import { designationLabel, MONTHS, monthName } from '../lib/format.js';
import { Alert, Avatar, Badge, Button, DataState, Empty, FormError, PageHead, Select, SkeletonTable, Tabs, Textarea, useToast } from '../components/ui.jsx';

const TONE = { A: 'green', B: 'blue', C: 'amber', D: 'red' }; const MEANING = { A: 'Outstanding', B: 'Meets expectations', C: 'Needs improvement', D: 'Unsatisfactory' };
const Grade = ({ g }) => <Badge tone={TONE[g]}>Grade {g}</Badge>;

function RateTeam({ onSaved }) {
  const toast = useToast(); const team = useFetch(() => api.get('/api/employees/team')); const now = new Date();
  const f = useForm({ employeeId: '', month: now.getMonth() + 1, year: now.getFullYear(), grade: 'B', comments: '' }, (v) => ({ ...(!v.employeeId && { employeeId: 'Choose a team member.' }), ...(v.comments.length > 1000 && { comments: 'Keep comments under 1000 characters.' }) }));
  const save = f.submit(async (v) => { await api.post('/api/ratings', { employeeId: Number(v.employeeId), grade: v.grade, comments: v.comments.trim() || null, month: Number(v.month), year: Number(v.year) }); toast.success('Rating saved.'); f.setValues((s) => ({ ...s, comments: '' })); onSaved(); });
  return (
    <section className="card card-pad stack"><div><h3>Rate a team member</h3><p className="muted small">One rating per person per month. Submitting again updates it.</p></div>
      <DataState res={team} skeleton={<SkeletonTable cols={2} rows={2} />} isEmpty={(d) => d.length === 0} empty={<Empty icon={Star} title="No direct reports" text="Employees who report to you appear here." />}>
        {(d) => (<form className="stack" onSubmit={save} noValidate><FormError>{f.formError}</FormError>
          <div className="grid c3"><Select label="Team member" required value={f.values.employeeId} onChange={f.set('employeeId')} error={f.errors.employeeId}><option value="">Choose...</option>{d.map((e) => <option key={e.id} value={e.id}>{e.fullName} ({designationLabel(e.designation)})</option>)}</Select>
            <Select label="Month" value={f.values.month} onChange={f.set('month')}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select>
            <Select label="Year" value={f.values.year} onChange={f.set('year')}>{[now.getFullYear() - 1, now.getFullYear()].map((y) => <option key={y}>{y}</option>)}</Select></div>
          <div className="field"><span className="label">Grade</span><div className="grid c4 keep2">{['A', 'B', 'C', 'D'].map((g) => (<label key={g} className="choice"><input type="radio" name="grade" checked={f.values.grade === g} onChange={() => f.set('grade')(g)} /><span><b>{g}</b><span className="hint" style={{ display: 'block' }}>{MEANING[g]}</span></span></label>))}</div></div>
          <Textarea label="Comments" value={f.values.comments} onChange={f.set('comments')} error={f.errors.comments} hint="Optional, but specific feedback helps." />
          <div><Button type="submit" icon={Medal} loading={f.busy}>Save rating</Button></div></form>)}
      </DataState>
    </section>
  );
}

function Table({ res, who }) {
  return (
    <DataState res={res} skeleton={<SkeletonTable cols={4} />} empty={<Empty icon={Star} title="No ratings yet" />}>
      {(d) => (<div className="table-wrap"><table className="table"><thead><tr>{who && <th>Employee</th>}<th>Period</th><th>Grade</th><th className="hide-sm">Rated by</th><th>Comments</th></tr></thead>
        <tbody>{[...d].sort((a, b) => b.year - a.year || b.month - a.month).map((r) => (<tr key={r.id}>{who && <td><b>{r.employeeName}</b></td>}<td>{monthName(r.month)} {r.year}</td><td><Grade g={r.grade} /></td><td className="hide-sm">{r.ratedByName}</td><td style={{ maxWidth: 360 }}>{r.comments || <span className="muted">-</span>}</td></tr>))}</tbody></table></div>)}
    </DataState>
  );
}

export default function Ratings() {
  useTitle('Ratings'); const { user, isManager, isStaff } = useAuth(); const [tab, setTab] = useState(isManager ? 'team' : 'mine');
  const mine = useFetch(() => api.get('/api/ratings/my')); const given = useFetch(() => api.get('/api/ratings/given'), [], { enabled: isManager }); const all = useFetch(() => api.get('/api/ratings'), [], { enabled: isStaff });
  useEffect(() => {
    if (Array.isArray(mine.data)) markRead(user?.id, 'ratings', mine.data.map((r) => r.id));
  }, [mine.data, user?.id]);
  return (
    <div className="stack lg"><PageHead title="Performance ratings" sub="Monthly grades from managers." />
      <Tabs value={tab} onChange={setTab} items={[{ key: 'team', label: 'Rate my team', show: isManager }, { key: 'given', label: 'Ratings I gave', show: isManager }, { key: 'mine', label: 'My ratings' }, { key: 'all', label: 'All ratings', show: isStaff }]} />
      {tab === 'team' && <RateTeam onSaved={() => given.reload({ silent: true })} />}
      {tab === 'given' && <section className="card"><div className="card-head"><h3>Ratings I gave</h3></div><Table res={given} who /></section>}
      {tab === 'mine' && <section className="card"><div className="card-head"><h3>My ratings</h3></div><Table res={mine} /></section>}
      {tab === 'all' && <section className="card"><div className="card-head"><h3>All ratings</h3></div><Table res={all} who /></section>}
    </div>
  );
}
