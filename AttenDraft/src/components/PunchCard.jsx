import { useEffect, useState } from 'react';
import { LogIn, LogOut, Timer } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/hooks.js';
import { fmtDate, fmtHours, fmtTime, parseApiTime, todayStr } from '../lib/format.js';
import { Badge, Button, ErrorState, Skeleton, useToast } from './ui.jsx';

// Today's check-in / check-out. GET /today answers 204 (null) until the first check-in.
export default function PunchCard({ onChange }) {
  const toast = useToast(); const res = useFetch(() => api.get('/api/attendance/today')); const [busy, setBusy] = useState(''); const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const act = async (kind) => {
    setBusy(kind);
    try {
      await api.post(`/api/attendance/${kind}`);
      const cur = await api.get('/api/attendance/today'); res.setData(cur);   // trust the stored record, not the POST reply
      if (kind === 'check-in' && !cur) { toast.error('The server accepted your check-in but did not save it. Please tell HR so it can be fixed.'); return; }
      toast.success(kind === 'check-in' ? 'Checked in. Have a great day!' : 'Checked out. See you tomorrow!'); onChange?.();
    }
    catch (x) { toast.error(x.message); } finally { setBusy(''); }
  };
  const a = res.data;
  const live = a?.checkIn && !a.checkOut ? Math.max(0, (now - parseApiTime(a.checkIn).getTime()) / 3600000) : null;
  return (
    <section className="card card-pad stack" style={{ background: 'linear-gradient(135deg, var(--brand), var(--brand-2))', color: '#fff', borderColor: 'transparent' }} aria-label="Today's attendance">
      <div className="row between wrap"><div><div className="small" style={{ color: '#ffcdb3', fontWeight: 700, letterSpacing: '.08em' }}>TODAY · {fmtDate(todayStr(), { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}</div></div>
        {a && <Badge tone={a.checkOut ? 'green' : 'peach'}>{a.checkOut ? 'Day complete' : 'Working'}</Badge>}</div>
      {res.error ? <ErrorState error={res.error} onRetry={res.reload} /> : res.loading && !a ? (<div className="stack sm"><Skeleton dark h={34} w="50%" /><Skeleton dark h={16} w="70%" /></div>) : (
        <>
          <div className="row wrap" style={{ gap: 28 }}>
            <div><div className="small" style={{ color: '#ffdccc' }}>Check-in</div><div style={{ fontFamily: 'var(--font-display)', fontSize: '1.9rem', fontWeight: 650 }}>{a ? fmtTime(a.checkIn) : '--:--'}</div></div>
            <div><div className="small" style={{ color: '#ffdccc' }}>Check-out</div><div style={{ fontFamily: 'var(--font-display)', fontSize: '1.9rem', fontWeight: 650 }}>{a?.checkOut ? fmtTime(a.checkOut) : '--:--'}</div></div>
            <div><div className="small" style={{ color: '#ffdccc' }}>Hours</div><div style={{ fontFamily: 'var(--font-display)', fontSize: '1.9rem', fontWeight: 650 }}>{a?.checkOut ? fmtHours(a.workedHours) : live != null ? fmtHours(live) : '--'}</div></div>
          </div>
          <div className="row wrap">
            {!a ? <Button variant="peach" size="lg" icon={LogIn} loading={busy === 'check-in'} onClick={() => act('check-in')}>Check in</Button>
              : !a.checkOut ? <Button variant="peach" size="lg" icon={LogOut} loading={busy === 'check-out'} onClick={() => act('check-out')}>Check out</Button>
              : <span className="row small" style={{ gap: 8, color: '#ffe6d9' }}><Timer size={16} />You have checked out for today.</span>}
          </div>
        </>)}
    </section>
  );
}
