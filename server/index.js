require('dotenv').config();
const express = require('express'), cors = require('cors'), bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken'), path = require('path'), crypto = require('crypto');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
const SECRET = process.env.JWT_SECRET || 'dev-secret';
const STATUSES = ['Pending', 'Processing', 'Ready for Pickup', 'Released', 'Rejected', 'Cancelled'];

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const sign = (u) => jwt.sign({ id: u.id, role: u.role, name: u.full_name }, SECRET, { expiresIn: '8h' });
const auth = (role) => (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET); }
  catch { return res.status(401).json({ error: 'Please log in again.' }); }
  if (role && req.user.role !== role) return res.status(403).json({ error: 'Not allowed.' });
  next();
};

// ---------- Auth ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const { full_name, email, password, address, contact_no } = req.body;
  if (![full_name, email, password, address, contact_no].every((v) => v && String(v).trim()))
    return res.status(400).json({ error: 'Fill in all fields.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password needs at least 8 characters.' });
  const [dup] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (dup.length) return res.status(409).json({ error: 'That email is already registered.' });
  const hash = await bcrypt.hash(password, 10);
  const [r] = await pool.query(
    'INSERT INTO users (full_name,email,password_hash,address,contact_no) VALUES (?,?,?,?,?)',
    [full_name.trim(), email.trim().toLowerCase(), hash, address.trim(), contact_no.trim()]);
  const user = { id: r.insertId, role: 'resident', full_name: full_name.trim() };
  res.status(201).json({ token: sign(user), user: { name: user.full_name, role: user.role } });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [String(email || '').trim().toLowerCase()]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password || '', u.password_hash)))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  res.json({ token: sign(u), user: { name: u.full_name, role: u.role } });
}));

// ---------- Documents ----------
app.get('/api/documents', wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM document_types WHERE is_active = TRUE ORDER BY name');
  res.json(rows);
}));

// ---------- Resident requests ----------
app.post('/api/requests', auth('resident'), wrap(async (req, res) => {
  const { document_type_id, purpose, copies, pickup_date } = req.body;
  const n = Number(copies);
  const today = new Date().toISOString().slice(0, 10);
  if (!purpose || !String(purpose).trim()) return res.status(400).json({ error: 'State the purpose of the request.' });
  if (!Number.isInteger(n) || n < 1 || n > 10) return res.status(400).json({ error: 'Copies must be 1 to 10.' });
  if (!pickup_date || pickup_date < today) return res.status(400).json({ error: 'Pick a pickup date from today onward.' });
  const [docs] = await pool.query('SELECT * FROM document_types WHERE id = ? AND is_active = TRUE', [document_type_id]);
  if (!docs.length) return res.status(404).json({ error: 'Document not found.' });
  const ref = 'BRG-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const total = Number(docs[0].est_fee) * n; // computed server-side, never trusted from client
  await pool.query(
    'INSERT INTO requests (reference_no,user_id,document_type_id,purpose,copies,pickup_date,est_total) VALUES (?,?,?,?,?,?,?)',
    [ref, req.user.id, docs[0].id, purpose.trim(), n, pickup_date, total]);
  res.status(201).json({ reference_no: ref, est_total: total });
}));

app.get('/api/requests/mine', auth('resident'), wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.*, d.name AS document_name FROM requests r JOIN document_types d ON d.id = r.document_type_id
     WHERE r.user_id = ? ORDER BY r.created_at DESC`, [req.user.id]);
  res.json(rows);
}));

app.patch('/api/requests/:id/cancel', auth('resident'), wrap(async (req, res) => {
  const [r] = await pool.query(
    "UPDATE requests SET status='Cancelled' WHERE id=? AND user_id=? AND status='Pending'", [req.params.id, req.user.id]);
  if (!r.affectedRows) return res.status(400).json({ error: 'Only pending requests can be cancelled.' });
  res.json({ ok: true });
}));

// ---------- Admin ----------
app.get('/api/admin/requests', auth('admin'), wrap(async (req, res) => {
  const where = STATUSES.includes(req.query.status) ? 'WHERE r.status = ?' : '';
  const [rows] = await pool.query(
    `SELECT r.*, d.name AS document_name, u.full_name, u.contact_no, u.address
     FROM requests r JOIN document_types d ON d.id = r.document_type_id JOIN users u ON u.id = r.user_id
     ${where} ORDER BY r.created_at DESC`, where ? [req.query.status] : []);
  res.json(rows);
}));

app.patch('/api/admin/requests/:id', auth('admin'), wrap(async (req, res) => {
  const { status, remarks } = req.body;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  await pool.query('UPDATE requests SET status=?, remarks=? WHERE id=?', [status, remarks || null, req.params.id]);
  res.json({ ok: true });
}));

app.get('/api/admin/documents', auth('admin'), wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM document_types ORDER BY name');
  res.json(rows);
}));

app.put('/api/admin/documents/:id', auth('admin'), wrap(async (req, res) => {
  const { est_fee, is_active } = req.body;
  if (!(Number(est_fee) >= 0)) return res.status(400).json({ error: 'Fee must be 0 or more.' });
  await pool.query('UPDATE document_types SET est_fee=?, is_active=? WHERE id=?', [est_fee, !!is_active, req.params.id]);
  res.json({ ok: true });
}));

// ---------- Settings (barangay name + logo) ----------
const getSettings = async () => {
  const [rows] = await pool.query('SELECT key_name, val FROM settings');
  const s = { barangay_name: 'Barangay Hall', logo: '' };
  rows.forEach((r) => { s[r.key_name] = r.val; });
  return s;
};
app.get('/api/settings', wrap(async (_req, res) => res.json(await getSettings())));
app.put('/api/admin/settings', auth('admin'), wrap(async (req, res) => {
  const { barangay_name, logo } = req.body;
  if (!barangay_name || !barangay_name.trim()) return res.status(400).json({ error: 'Enter the barangay name.' });
  if (logo && (!/^data:image\/(png|jpeg|webp);base64,/.test(logo) || logo.length > 600000))
    return res.status(400).json({ error: 'Logo must be a PNG, JPG or WebP image under about 400 KB.' });
  const up = 'INSERT INTO settings (key_name, val) VALUES (?, ?) ON DUPLICATE KEY UPDATE val = VALUES(val)';
  await pool.query(up, ['barangay_name', barangay_name.trim().slice(0, 80)]);
  await pool.query(up, ['logo', logo || '']);
  res.json({ ok: true });
}));

// ---------- Static client (production) ----------
const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.get(/^\/(?!api).*/, (_req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));

app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong on the server.' }); });

async function ensureSettings() {
  await pool.query('CREATE TABLE IF NOT EXISTS settings (key_name VARCHAR(40) PRIMARY KEY, val MEDIUMTEXT NOT NULL)');
  await pool.query("INSERT IGNORE INTO settings (key_name, val) VALUES ('barangay_name','Barangay Hall'), ('logo','')");
}
async function ensureAdmin() {
  await ensureSettings();
  const [a] = await pool.query("SELECT id FROM users WHERE role='admin' LIMIT 1");
  if (a.length || !process.env.ADMIN_EMAIL) return;
  await pool.query("INSERT INTO users (full_name,email,password_hash,address,contact_no,role) VALUES ('Barangay Staff',?,?,'Barangay Hall','-','admin')",
    [process.env.ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(process.env.ADMIN_PASSWORD, 10)]);
  console.log('Admin account created:', process.env.ADMIN_EMAIL);
}
const port = process.env.PORT || 3000;
ensureAdmin().then(() => app.listen(port, () => console.log('Server on :' + port))).catch((e) => { console.error(e); process.exit(1); });
