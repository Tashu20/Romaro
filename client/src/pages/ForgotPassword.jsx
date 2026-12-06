import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib.jsx';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setBusy(true);
    try {
      const result = await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setMessage(result.message || 'If an account exists for that email, a reset link has been sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="wrap narrow auth-page">
      <h1>Forgot Password?</h1>
      <p className="muted">Enter the email address linked to your Roamora account. We’ll send you a link to reset your password.</p>
      <form className="panel" onSubmit={submit}>
        <label>Email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
        {error && <p className="alert">{error}</p>}
        {message && <p className="notice">{message}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <Link className="link" to="/login">Back to log in</Link>
      </form>
    </section>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await api('/auth/reset-password', {
        method: 'POST',
        body: { token, password },
      });
      setMessage(result.message || 'Your password has been reset. You can now log in.');
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="wrap narrow auth-page">
      <h1>Reset Password</h1>
      <p className="muted">Choose a new password for your Roamora account.</p>
      {!token ? <div className="panel"><p className="alert">This reset link is missing its token. Please request a new one.</p><Link className="link" to="/forgot-password">Request a new reset link</Link></div> : (
        <form className="panel" onSubmit={submit}>
          <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <small className="muted">At least 8 characters with letters and numbers.</small>
          <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
          {error && <p className="alert">{error}</p>}
          {message && <p className="notice">{message}</p>}
          {!message && <button className="btn wide" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>}
          {message && <Link className="btn wide center" to="/login">Go to log in</Link>}
          <Link className="link" to="/login">Back to log in</Link>
        </form>
      )}
    </section>
  );
}
