import { useEffect, useState } from 'react';
import { api } from './api.js';
import Auth from './Auth.jsx';
import Documents from './Documents.jsx';
import MyRequests from './MyRequests.jsx';
import Admin from './Admin.jsx';

const saved = () => JSON.parse(localStorage.getItem('user') || 'null');

export default function App() {
  const [user, setUser] = useState(saved);
  const [view, setView] = useState(() => (saved()?.role === 'admin' ? 'admin' : 'documents'));
  const [settings, setSettings] = useState({ barangay_name: 'Barangay Hall', logo: '' });

  useEffect(() => { api('/settings').then(setSettings).catch(() => {}); }, []);
  useEffect(() => { document.title = settings.barangay_name + ' | Document requests'; }, [settings]);

  const login = ({ token, user }) => {
    localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user));
    setUser(user); setView(user.role === 'admin' ? 'admin' : 'documents');
  };
  const logout = () => { localStorage.clear(); setUser(null); };

  const tabs = user?.role === 'admin'
    ? [['admin', 'Requests'], ['fees', 'Fees'], ['settings', 'Settings']]
    : [['documents', 'Request a document'], ['mine', 'My requests']];

  return (
    <>
      <header className="top">
        <div className="brand">
          {settings.logo
            ? <img className="logo" src={settings.logo} alt="" />
            : <span className="seal" aria-hidden="true">{settings.barangay_name.charAt(0)}</span>}
          <div><strong>{settings.barangay_name}</strong><small>Document requests</small></div>
        </div>
        {user && (
          <nav aria-label="Main">
            {tabs.map(([k, label]) => (
              <button key={k} className={view === k ? 'tab on' : 'tab'} onClick={() => setView(k)}>{label}</button>
            ))}
            <span className="who">{user.name}</span>
            <button className="tab" onClick={logout}>Log out</button>
          </nav>
        )}
      </header>
      <main>
        {!user && <Auth onLogin={login} />}
        {user && view === 'documents' && <Documents onDone={() => setView('mine')} />}
        {user && view === 'mine' && <MyRequests />}
        {user && view === 'admin' && <Admin mode="requests" />}
        {user && view === 'fees' && <Admin mode="fees" />}
        {user && view === 'settings' && <Admin mode="settings" settings={settings} onSaved={setSettings} />}
      </main>
    </>
  );
}
