import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Fingerprint, Mail } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { Button, FormError, Input } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useForm, useTitle } from '../lib/hooks.js';
import { EMAIL } from '../lib/validate.js';

const validate = (v) => ({ ...(!EMAIL.test((v.email || '').trim()) && { email: 'Enter a valid work email address.' }) });

export default function ForgotPassword() {
  useTitle('Forgot password');
  const { session } = useAuth();
  const [sent, setSent] = useState(false);
  const f = useForm({ email: '' }, validate);
  if (session) return <Navigate to="/dashboard" replace />;

  const submit = f.submit(async (v) => {
    await api.post('/api/auth/forgot-password', { email: v.email.trim() }, { auth: false });
    setSent(true);
  });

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
          {sent ? (
            <>
              <div className="auth-success-icon"><CheckCircle2 size={30} /></div>
              <div><h1>Check your email</h1><p className="muted" style={{ marginTop: 8 }}>If this work email is registered, we sent your password recovery instructions to it.</p></div>
              <div className="alert info">For security, the email address is not shown. Please check your inbox and spam folder.</div>
              <Link to="/login" className="btn btn-secondary btn-lg btn-block"><ArrowLeft size={18} />Back to sign in</Link>
            </>
          ) : (
            <>
              <div><h1>Forgot password?</h1><p className="muted" style={{ marginTop: 8 }}>Enter your work email and we will send password recovery instructions.</p></div>
              <form className="stack" onSubmit={submit} noValidate>
                <FormError>{f.formError}</FormError>
                <Input label="Work email" type="email" autoComplete="email" value={f.values.email} onChange={f.set('email')} error={f.errors.email} required />
                <Button type="submit" size="lg" block loading={f.busy} icon={Mail}>Send reset link</Button>
              </form>
              <Link to="/login" className="btn btn-ghost btn-block"><ArrowLeft size={18} />Back to sign in</Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
