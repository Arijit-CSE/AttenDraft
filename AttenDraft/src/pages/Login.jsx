import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Fingerprint } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { Button, Field, FormError, Input, useToast } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useForm, useTitle } from '../lib/hooks.js';
import { validateLogin } from '../lib/validate.js';

export default function Login() {
  useTitle('Sign in'); const { login, session, expired, clearExpired } = useAuth(); const nav = useNavigate(); const loc = useLocation(); const toast = useToast(); const [show, setShow] = useState(false);
  const f = useForm({ email: '', password: '' }, validateLogin);
  if (session) return <Navigate to="/dashboard" replace />;
  const submit = f.submit(async (v) => { await login(v.email.trim(), v.password); toast.success('Welcome back!'); nav(loc.state?.from || '/dashboard', { replace: true }); });
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo theme="dark" size={46} />
        <div className="stack lg" style={{ position: 'relative', zIndex: 1 }}>
          <h2>Your workday, on the record.</h2>
          <p>Check in, apply for leave, download payslips and reach HR, all in one place.</p>
          <div className="punch" aria-hidden="true">
            <div className="row between small" style={{ color: '#ffcdb3' }}><span>TODAY</span><span>Welcome</span></div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.3rem', fontWeight: 650, margin: '6px 0 2px' }}>09:02 AM</div>
            <div className="row" style={{ gap: 8, color: '#ffe6d9' }}><Fingerprint size={18} />Checked in · on time</div>
          </div>
        </div>
        <span className="small" style={{ color: '#f5b9c9', position: 'relative', zIndex: 1 }}>© {new Date().getFullYear()} AttenDraft Technologies Pvt. Ltd.</span>
        <span className="blob b1" /><span className="blob b2" />
      </aside>
      <section className="auth-main">
        <div className="mobile-logo"><Logo size={40} /></div>
        <div className="auth-card stack lg">
          <div><h1>Sign in</h1><p className="muted" style={{ marginTop: 8 }}>Use the email and password from HR.</p></div>
          <form className="stack" onSubmit={submit} noValidate>
            {expired && <div className="alert warn" role="status">Your session has ended. Please sign in again.</div>}
            <FormError>{f.formError}</FormError>
            <Input label="Work email" type="email" autoComplete="username" value={f.values.email} onChange={(e) => { clearExpired(); f.set('email')(e); }} error={f.errors.email} required />
            <Field label="Password" error={f.errors.password} required>{(a) => (
              <div className="input-group"><input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={f.values.password} onChange={f.set('password')} {...a} />
                <button type="button" className="btn btn-ghost btn-icon btn-sm adorn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>)}</Field>
            <Button type="submit" size="lg" block loading={f.busy}>Sign in</Button>
          </form>
          <Link to="/forgot-password" className="btn btn-secondary btn-block">Forgot password?</Link>
        </div>
      </section>
    </div>
  );
}
