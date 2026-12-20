import { useState } from 'react';
import { login, signup } from '../api.js';

export default function AuthPanel({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const isSignup = mode === 'signup';

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, credentials: undefined }));
    setFormError('');
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      const result = isSignup
        ? await signup({ name: form.name, email: form.email, password: form.password })
        : await login({ email: form.email, password: form.password });
      onAuthenticated(result.user);
    } catch (error) {
      setErrors(error.fields ?? {});
      setFormError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="brand-mark" aria-hidden="true">S</div>
        <p className="eyebrow">SWEETY · GLUCOSE TRACKER</p>
        <h1 id="auth-title">{isSignup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-copy">Your readings, reports, and notes in one calm place.</p>
        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={!isSignup} className={!isSignup ? 'active' : ''} onClick={() => { setMode('login'); setErrors({}); setFormError(''); }}>Log in</button>
          <button type="button" role="tab" aria-selected={isSignup} className={isSignup ? 'active' : ''} onClick={() => { setMode('signup'); setErrors({}); setFormError(''); }}>Sign up</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {isSignup && <div className="field"><label htmlFor="name">Name</label><input id="name" autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} aria-invalid={Boolean(errors.name)} required />{errors.name && <p className="field-error">{errors.name}</p>}</div>}
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} aria-invalid={Boolean(errors.email)} required />{errors.email && <p className="field-error">{errors.email}</p>}</div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} minLength={8} value={form.password} onChange={(event) => update('password', event.target.value)} aria-invalid={Boolean(errors.password)} required />{errors.password && <p className="field-error">{errors.password}</p>}</div>
          {(formError || errors.credentials) && <p className="alert" role="alert">{errors.credentials ?? formError}</p>}
          <button type="submit" className="button primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}</button>
        </form>
        <p className="demo-note"><strong>Demo account</strong><br />demo@kenpath.dev · SweetyDemo2026!</p>
        <p className="auth-foot">Demo data only. This app is not medical advice.</p>
      </section>
    </main>
  );
}
