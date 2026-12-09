import { useEffect, useState } from 'react';
import { api, peso } from './api.js';
import Notice from './Notice.jsx';

const today = () => new Date().toISOString().slice(0, 10);

export default function Documents({ onDone }) {
  const [docs, setDocs] = useState([]);
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState({ purpose: '', copies: 1, pickup_date: today() });
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => { api('/documents').then(setDocs).catch((e) => setErr(e.message)); }, []);

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { setDone(await api('/requests', { method: 'POST', body: { ...form, document_type_id: sel.id } })); }
    catch (x) { setErr(x.message); }
  };

  if (done) return (
    <section className="panel center">
      <h2>Request received</h2>
      <p>Your reference number</p>
      <p className="ref">{done.reference_no}</p>
      <p>Estimated preparation fee: <strong>{peso(done.est_total)}</strong></p>
      <Notice />
      <button className="btn" onClick={onDone}>View my requests</button>
    </section>
  );

  if (sel) return (
    <section className="panel narrow">
      <button className="link" onClick={() => setSel(null)}>Back to documents</button>
      <h2>{sel.name}</h2>
      <p>Bring: {sel.requirements}</p>
      <form onSubmit={submit}>
        <label>Purpose<input required maxLength={255} placeholder="e.g. Job application" value={form.purpose}
          onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></label>
        <div className="row">
          <label>Copies<input type="number" min="1" max="10" value={form.copies}
            onChange={(e) => setForm({ ...form, copies: e.target.value })} /></label>
          <label>Pickup date<input type="date" min={today()} required value={form.pickup_date}
            onChange={(e) => setForm({ ...form, pickup_date: e.target.value })} /></label>
        </div>
        <p className="est">Estimated preparation fee <strong>{peso(sel.est_fee * (Number(form.copies) || 0))}</strong></p>
        <Notice />
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn">Submit request</button>
      </form>
    </section>
  );

  return (
    <section>
      <h1>Which document do you need?</h1>
      {err && <p className="err" role="alert">{err}</p>}
      <Notice />
      <ul className="grid">
        {docs.map((d) => (
          <li key={d.id} className="card">
            <h3>{d.name}</h3>
            <p>{d.description}</p>
            <p className="meta">Ready in about {d.processing_days} working day{d.processing_days > 1 ? 's' : ''}</p>
            <div className="foot">
              <span className="fee">{Number(d.est_fee) ? 'Est. ' + peso(d.est_fee) : 'No preparation fee'}</span>
              <button className="btn sm" onClick={() => setSel(d)}>Request</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
