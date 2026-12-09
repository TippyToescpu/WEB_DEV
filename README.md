# Barangay Document Request System

Stack: semantic HTML5 + responsive CSS, React 18 (Vite), Node.js/Express, MySQL.

## Features
- Residents register/log in (bcrypt + JWT), browse documents, submit requests, track status, cancel pending ones.
- Each document shows an **estimated preparation fee only**. The system takes no payment and issues no receipt; the
  final amount and official receipt are handled on-site at the Barangay Hall (a notice appears on every fee screen).
- Staff (admin role) update request status and remarks, filter by status, and edit estimated fees / hide documents.
- Totals are computed on the server; roles are enforced by API middleware; all queries are parameterized.

## Run locally
1. `mysql -u root -p < database/schema.sql`
2. `cd server && cp .env.example .env` (edit DB + admin credentials), then `npm install && npm start`
   (first start auto-creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD)
3. `cd client && npm install && npm run dev`, then open http://localhost:5173

## Deploy (single service)
1. `cd client && npm install && npm run build` (creates `client/dist`, which Express serves).
2. Host MySQL (Railway, Aiven, or cPanel) and import `schema.sql`.
3. Deploy the repo on Render/Railway/VPS with the env vars from `.env.example`
   (build: `cd client && npm i && npm run build && cd ../server && npm i`; start: `node server/index.js`).
   Set a strong JWT_SECRET and admin password.

## API summary
POST /api/auth/register, /api/auth/login · GET /api/documents · POST /api/requests · GET /api/requests/mine ·
PATCH /api/requests/:id/cancel · GET /api/admin/requests?status= · PATCH /api/admin/requests/:id ·
GET/PUT /api/admin/documents
