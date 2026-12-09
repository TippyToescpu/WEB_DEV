import { useEffect, useState } from 'react';
import { api, peso } from './api.js';

const STATUSES = ['Pending', 'Processing', 'Ready for Pickup', 'Released', 'Rejected', 'Cancelled'];

function Requests() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState('');
  const [err, setErr] = useState('');
  const load = () => api('/admin/requests' + (filter ? '?status=' + encodeURIComponent(filter) : '')).then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [filter]);

  const update = async (r, status, remarks = r.remarks) => {
    try { await api('/admin/requests/' + r.id, { method: 'PATCH', body: { status, remarks } }); load(); }
    catch (x) { setErr(x.message); }
  };

  return (
    <section>
      <h1>Requests</h1>
      <label className="inline">Show
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="scroll">
        <table>
          <thead><tr><th>Reference</th><th>Resident</th><th>Document</th><th>Copies</th><th>Pickup</th><th>Est. fee</th><th>Status</th><th>Remarks</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.reference_no}</td>
                <td>{r.full_name}<small className="rem">{r.contact_no}</small></td>
                <td>{r.document_name}<small className="rem">{r.purpose}</small></td>
                <td>{r.copies}</td><td>{r.pickup_date}</td><td>{peso(r.est_total)}</td>
                <td><select aria-label="Status" value={r.status} onChange={(e) => update(r, e.target.value)}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td><input aria-label="Remarks" defaultValue={r.remarks || ''} maxLength={255}
                  onBlur={(e) => e.target.value !== (r.remarks || '') && update(r, r.status, e.target.value)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>No requests match this filter.</p>}
    </section>
  );
}

function Fees() {
  const [docs, setDocs] = useState([]);
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/admin/documents').then(setDocs); }, []);
  const edit = (id, k, v) => setDocs(docs.map((d) => (d.id === id ? { ...d, [k]: v } : d)));
  const save = async (d) => {
    try { await api('/admin/documents/' + d.id, { method: 'PUT', body: d }); setMsg(d.name + ' saved.'); }
    catch (x) { setMsg(x.message); }
  };
  return (
    <section>
      <h1>Estimated fees</h1>
      <p>These are the preparation amounts residents see. They are estimates, not receipts.</p>
      <p role="status">{msg}</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Document</th><th>Est. fee (PHP)</th><th>Offered</th><th></th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id}>
                <td>{d.name}</td>
                <td><input type="number" min="0" step="1" value={d.est_fee} onChange={(e) => edit(d.id, 'est_fee', e.target.value)} /></td>
                <td><input type="checkbox" checked={!!d.is_active} onChange={(e) => edit(d.id, 'is_active', e.target.checked)} /></td>
                <td><button className="btn sm" onClick={() => save(d)}>Save</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Settings({ settings, onSaved }) {
  const [name, setName] = useState(settings.barangay_name);
  const [logo, setLogo] = useState(settings.logo);
  const [msg, setMsg] = useState('');
  useEffect(() => { setName(settings.barangay_name); setLogo(settings.logo); }, [settings]);

  const pick = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return setMsg('Choose an image file.');
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 256 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      setLogo(c.toDataURL('image/png')); URL.revokeObjectURL(url); setMsg('');
    };
    img.onerror = () => setMsg('That image could not be read.');
    img.src = url;
  };
  const save = async (e) => {
    e.preventDefault();
    try { await api('/admin/settings', { method: 'PUT', body: { barangay_name: name, logo } });
      onSaved({ barangay_name: name.trim(), logo }); setMsg('Saved.'); }
    catch (x) { setMsg(x.message); }
  };
  return (
    <section className="panel narrow">
      <h1>Barangay profile</h1>
      <form onSubmit={save}>
        <label>Barangay name<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="logo-edit">
          {logo ? <img src={logo} alt="Current logo" /> : <span className="seal" aria-hidden="true">{name.charAt(0) || 'B'}</span>}
          <div>
            <label className="btn ghost">Upload logo<input type="file" accept="image/*" hidden onChange={pick} /></label>
            {logo && <button type="button" className="link" onClick={() => setLogo('')}>Remove logo</button>}
          </div>
        </div>
        <p className="meta">PNG, JPG or WebP. It is resized automatically and shown in the header.</p>
        <p role="status" className={msg === 'Saved.' ? 'ok' : 'err'}>{msg}</p>
        <button className="btn">Save changes</button>
      </form>
    </section>
  );
}

export default function Admin({ mode, settings, onSaved }) {
  if (mode === 'fees') return <Fees />;
  if (mode === 'settings') return <Settings settings={settings} onSaved={onSaved} />;
  return <Requests />;
}
