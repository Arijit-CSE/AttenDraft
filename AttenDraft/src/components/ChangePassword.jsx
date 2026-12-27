import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../lib/api.js';
import { useForm } from '../lib/hooks.js';
import { validatePassword } from '../lib/validate.js';
import { Button, Field, FormError, useToast } from './ui.jsx';

const Pw = ({ label, value, onChange, error, autoComplete, hint }) => {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} error={error} hint={hint} required>{(a) => (
      <div className="input-group"><input className="input" type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} {...a} />
        <button type="button" className="btn btn-ghost btn-icon btn-sm adorn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>)}</Field>
  );
};

// Uses /api/profile/change-password (8+ characters, and it clears the first-login flag).
export default function ChangePassword({ onDone, submitLabel = 'Update password' }) {
  const toast = useToast();
  const f = useForm({ currentPassword: '', newPassword: '', confirm: '' }, validatePassword);
  const save = f.submit(async (v) => {
    await api.post('/api/profile/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword });
    toast.success('Password updated.'); f.setValues({ currentPassword: '', newPassword: '', confirm: '' }); onDone?.();
  });
  return (
    <form className="stack" onSubmit={save} noValidate>
      <FormError>{f.formError}</FormError>
      <Pw label="Current password" value={f.values.currentPassword} onChange={f.set('currentPassword')} error={f.errors.currentPassword} autoComplete="current-password" />
      <Pw label="New password" value={f.values.newPassword} onChange={f.set('newPassword')} error={f.errors.newPassword} autoComplete="new-password" hint="At least 8 characters. Mix upper and lower case, digits and a symbol for a stronger password." />
      <Pw label="Confirm new password" value={f.values.confirm} onChange={f.set('confirm')} error={f.errors.confirm} autoComplete="new-password" />
      <div><Button type="submit" loading={f.busy}>{submitLabel}</Button></div>
    </form>
  );
}
