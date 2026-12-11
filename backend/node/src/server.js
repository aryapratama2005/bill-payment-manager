/**
 * BILL & PAYMENT MANAGER — Node.js + Express + MySQL API
 * Endpoint sama dengan versi PHP: /api?action=...
 * Juga menyajikan frontend statis dari folder root aplikasi.
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const repo = require('./repositories');

const app = express();
const PORT = Number(process.env.PORT || 3000);

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'bill_payment_manager',
  charset: 'utf8mb4',
  connectionLimit: 10,
  dateStrings: true
});

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '25mb' }));

// API key opsional
app.use('/api', (req, res, next) => {
  const key = process.env.API_KEY;
  if (key && req.get('X-API-Key') !== key) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  next();
});

class ValidationError extends Error {}

const actions = {
  bootstrap: async () => ({
    settings: await repo.settings.all(pool),
    customers: await repo.customers.all(pool),
    bills: await repo.bills.all(pool),
    assets: await repo.assets.all(pool)
  }),
  saveSettings: async b => { await repo.settings.save(pool, b); return true; },
  saveCustomer: async b => { await repo.customers.save(pool, b); return true; },
  deleteCustomer: async b => { await repo.customers.remove(pool, String(b.id || '')); return true; },
  saveBill: async b => { await repo.bills.save(pool, b); return true; },
  deleteBill: async b => { await repo.bills.remove(pool, String(b.id || '')); return true; },
  saveAsset: async b => { await repo.assets.save(pool, String(b.id || ''), String(b.data || '')); return true; },
  deleteAsset: async b => { await repo.assets.remove(pool, String(b.id || '')); return true; },
  reset: async () => { await repo.reset(pool); return true; },
  import: async data => {
    if (!data || !Array.isArray(data.bills) || !Array.isArray(data.customers)) throw new ValidationError('Format backup tidak valid');
    await repo.reset(pool);
    await repo.settings.save(pool, data.settings || {});
    for (const [id, img] of Object.entries(data.assets || {})) await repo.assets.save(pool, id, img);
    for (const c of data.customers) await repo.customers.save(pool, c);
    for (const b of data.bills) await repo.bills.save(pool, b);
    return true;
  }
};

async function handle(req, res) {
  const action = String(req.query.action || '').replace(/[^a-zA-Z]/g, '');
  const fn = actions[action];
  if (!fn) return res.status(422).json({ ok: false, error: 'Action tidak dikenal: ' + action });
  if (action !== 'bootstrap' && req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Gunakan metode POST' });
  try {
    const data = await fn(req.body || {});
    res.json({ ok: true, data });
  } catch (err) {
    if (err instanceof ValidationError || err.name === 'ValidationError') return res.status(422).json({ ok: false, error: err.message });
    console.error('[BPM]', err);
    res.status(500).json({ ok: false, error: 'Terjadi kesalahan server' });
  }
}
app.get('/api', handle);
app.post('/api', handle);

// frontend statis (index.html di root aplikasi)
const webRoot = path.resolve(__dirname, '../../..');
// jangan sajikan kode backend / database / .env
app.use(['/backend', '/database'], (req, res) => res.status(404).end());
app.use(express.static(webRoot, { index: 'index.html' }));

app.listen(PORT, () => {
  console.log(`Bill & Payment Manager berjalan di http://localhost:${PORT}`);
  console.log(`Set assets/js/config.js -> driver: 'api', apiBase: '/api'`);
});

