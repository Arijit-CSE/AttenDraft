import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { Button, FormError, Input } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useForm, useTitle } from '../lib/hooks.js';

const validate = (v) => ({
  ...((v.newPassword || '').length < 8 && { newPassword: 'Password must be at least 8 characters.' }),
  ...(v.newPassword !== v.confirmPassword && { confirmPassword: 'Passwords do not match.' }),
});

export default function ResetPassword() {
  useTitle('Reset password');
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [done, setDone] = useState(false);
  const f = useForm({ newPassword: '', confirmPassword: '' }, validate);

  const submit = f.submit(async (v) => {
    await api.post('/api/auth/reset-password', { token, newPassword: v.newPassword }, { auth: false });
    setDone(true);
  });

  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo theme="dark" size={46} />
        <div className="stack lg" style={{ position: 'relative', zIndex: 1 }}>
          <h2>Your workday, on the record.</h2>
          <p>Check in, apply for leave, download payslips and reach HR, all in one place.</p>
        </div>
      </aside>
      <section className="auth-main">
        <div className="mobile-logo"><Logo size={40} /></div>
        <div className="auth-card stack lg">
          {done ? (
            <>
              <div className="auth-success-icon"><CheckCircle2 size={30} /></div>
              <div><h1>Password updated</h1><p className="muted" style={{ marginTop: 8 }}>You can now sign in with your new password.</p></div>
              <Link to="/login" className="btn btn-primary btn-lg btn-block"><ArrowLeft size={18} />Back to sign in</Link>
            </>
          ) : (
            <>
              <div><h1>Reset password</h1><p className="muted" style={{ marginTop: 8 }}>Choose a new password for your account.</p></div>
              {!token && <div className="alert warn">This password reset link is invalid or has expired.</div>}
              <form className="stack" onSubmit={submit} noValidate>
                <FormError>{f.formError}</FormError>
                <Input label="New password" type="password" autoComplete="new-password" value={f.values.newPassword} onChange={f.set('newPassword')} error={f.errors.newPassword} required disabled={!token} />
                <Input label="Confirm password" type="password" autoComplete="new-password" value={f.values.confirmPassword} onChange={f.set('confirmPassword')} error={f.errors.confirmPassword} required disabled={!token} />
                <Button type="submit" size="lg" block loading={f.busy} icon={KeyRound} disabled={!token}>Update password</Button>
              </form>
              <Link to="/login" className="btn btn-ghost btn-block"><ArrowLeft size={18} />Back to sign in</Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
