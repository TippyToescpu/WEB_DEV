import { useEffect, useState } from 'react';
import { api, peso } from './api.js';
import Notice from './Notice.jsx';

export const Badge = ({ s }) => <span className={'badge s-' + s.replace(/\s/g, '').toLowerCase()}>{s}</span>;

export default function MyRequests() {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = () => api('/requests/mine').then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    if (!confirm('Cancel this request?')) return;
    try { await api(`/requests/${id}/cancel`, { method: 'PATCH' }); load(); } catch (x) { setErr(x.message); }
  };

  return (
    <section>
      <h1>My requests</h1>
      <Notice />
      {err && <p className="err" role="alert">{err}</p>}
      {rows && !rows.length && <p>You have no requests yet. Choose a document to get started.</p>}
      {rows?.length > 0 && (
        <div className="scroll">
          <table>
            <thead><tr><th>Reference</th><th>Document</th><th>Copies</th><th>Pickup</th><th>Est. fee</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.reference_no}</td><td>{r.document_name}</td><td>{r.copies}</td><td>{r.pickup_date}</td>
                  <td>{peso(r.est_total)}</td>
                  <td><Badge s={r.status} />{r.remarks && <small className="rem">{r.remarks}</small>}</td>
                  <td>{r.status === 'Pending' && <button className="link" onClick={() => cancel(r.id)}>Cancel</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
