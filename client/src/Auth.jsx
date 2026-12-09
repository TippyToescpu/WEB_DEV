import { useState } from 'react';
import { api } from './api.js';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ full_name: '', email: '', password: '', address: '', contact_no: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { onLogin(await api(`/auth/${mode}`, { method: 'POST', body: f })); }
    catch (x) { setErr(x.message); }
  };

  return (
    <section className="auth">
      <div className="intro">
        <h1>Request barangay documents without the queue.</h1>
        <p>Choose a document, set your pickup date, and we will prepare it. Claim it at the Barangay Hall.</p>
      </div>
      <form onSubmit={submit} className="panel">
        <h2>{mode === 'login' ? 'Log in' : 'Create your account'}</h2>
        {mode === 'register' && (<>
          <label>Full name<input required value={f.full_name} onChange={set('full_name')} /></label>
          <label>Home address<input required value={f.address} onChange={set('address')} /></label>
          <label>Mobile number<input required inputMode="tel" value={f.contact_no} onChange={set('contact_no')} /></label>
        </>)}
        <label>Email<input type="email" required value={f.email} onChange={set('email')} /></label>
        <label>Password<input type="password" required minLength={8} value={f.password} onChange={set('password')} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn">{mode === 'login' ? 'Log in' : 'Create account'}</button>
        <button type="button" className="link" onClick={() => { setErr(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
          {mode === 'login' ? 'New resident? Create an account' : 'Have an account? Log in'}
        </button>
      </form>
    </section>
  );
}
