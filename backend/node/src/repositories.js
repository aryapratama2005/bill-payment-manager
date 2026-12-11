/**
 * Repository MySQL — struktur tabel lihat database/schema.sql
 */
class ValidationError extends Error { constructor(m) { super(m); this.name = 'ValidationError'; } }

const STATUSES = ['DRAFT', 'MENUNGGU', 'BELUM_LUNAS', 'SEBAGIAN', 'LUNAS', 'JATUH_TEMPO', 'DIBATALKAN', 'REFUND'];
const nil = v => (v === '' || v === undefined || v === null ? null : v);
const dt = iso => {
  const d = iso ? new Date(iso) : new Date();
  return (isNaN(d) ? new Date() : d).toISOString().slice(0, 19).replace('T', ' ');
};

const settings = {
  async all(pool) {
    const [rows] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'app'");
    return rows.length ? JSON.parse(rows[0].value) : {};
  },
  async save(pool, s) {
    await pool.query("INSERT INTO settings (`key`, `value`) VALUES ('app', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)", [JSON.stringify(s || {})]);
  }
};

const CUS_FIELDS = ['name', 'company', 'wa', 'phone', 'email', 'address', 'city', 'province', 'country', 'note'];
const customers = {
  async all(pool) {
    const [rows] = await pool.query('SELECT * FROM customers ORDER BY updated_at DESC');
    return rows.map(r => {
      const o = {};
      Object.entries(r).forEach(([k, v]) => { o[k] = v === null ? '' : v; });
      o.createdAt = r.created_at ? new Date(r.created_at).toISOString() : '';
      o.updatedAt = r.updated_at ? new Date(r.updated_at).toISOString() : '';
      delete o.created_at; delete o.updated_at;
      return o;
    });
  },
  async save(pool, c) {
    if (!c || !c.id || !String(c.name || '').trim()) throw new ValidationError('Customer id dan nama wajib diisi');
    const cols = CUS_FIELDS.join(', ');
    const upd = CUS_FIELDS.map(f => `${f} = VALUES(${f})`).join(', ');
    await pool.query(
      `INSERT INTO customers (id, ${cols}, created_at, updated_at) VALUES (?, ${CUS_FIELDS.map(() => '?').join(', ')}, ?, ?)
       ON DUPLICATE KEY UPDATE ${upd}, updated_at = VALUES(updated_at)`,
      [c.id, ...CUS_FIELDS.map(f => nil(c[f])), dt(c.createdAt), dt(c.updatedAt)]
    );
  },
  async remove(pool, id) { await pool.query('DELETE FROM customers WHERE id = ?', [id]); }
};

const bills = {
  async all(pool) {
    const [rows] = await pool.query('SELECT data FROM bills ORDER BY created_date DESC, created_time DESC');
    return rows.map(r => { try { return JSON.parse(r.data); } catch (e) { return null; } }).filter(Boolean);
  },
  async save(pool, b) {
    if (!b || !b.id || !b.number) throw new ValidationError('Bill id dan nomor wajib diisi');
    if (!['PAY', 'INV'].includes(b.type)) throw new ValidationError('Jenis bill tidak valid');
    if (!STATUSES.includes(b.status)) throw new ValidationError('Status bill tidak valid');
    if (!String((b.customer && b.customer.name) || '').trim()) throw new ValidationError('Nama customer wajib diisi');
    const [dup] = await pool.query('SELECT id FROM bills WHERE number = ? AND id <> ?', [b.number, b.id]);
    if (dup.length) throw new ValidationError('Nomor bill sudah dipakai');

    const sum = b._summary || {};
    const doc = { ...b };
    delete doc._summary;
    let customerId = nil(b.customerId);
    if (customerId) {
      const [c] = await pool.query('SELECT 1 FROM customers WHERE id = ?', [customerId]);
      if (!c.length) customerId = null;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO bills (id, type, number, customer_id, customer_name, customer_wa, customer_email, status, currency,
          created_date, created_time, due_date, pay_date, pay_time, grand_total, paid_total, balance, data, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE type=VALUES(type), number=VALUES(number), customer_id=VALUES(customer_id), customer_name=VALUES(customer_name),
          customer_wa=VALUES(customer_wa), customer_email=VALUES(customer_email), status=VALUES(status), currency=VALUES(currency),
          created_date=VALUES(created_date), created_time=VALUES(created_time), due_date=VALUES(due_date), pay_date=VALUES(pay_date),
          pay_time=VALUES(pay_time), grand_total=VALUES(grand_total), paid_total=VALUES(paid_total), balance=VALUES(balance),
          data=VALUES(data), updated_at=VALUES(updated_at)`,
        [b.id, b.type, b.number, customerId, b.customer.name, nil(b.customer.wa), nil(b.customer.email), b.status, String(b.currency || 'IDR').slice(0, 3),
          nil(b.createdDate), nil(b.createdTime), nil(b.dueDate), nil(b.payDate), nil(b.payTime),
          Number(sum.grand) || 0, Number(sum.paid) || 0, Number(sum.balance) || 0, JSON.stringify(doc), dt(b.createdAt), dt(b.updatedAt)]
      );
      await conn.query('DELETE FROM payments WHERE bill_id = ?', [b.id]);
      for (const p of b.payments || []) {
        await conn.query('INSERT INTO payments (id, bill_id, amount, pay_date, pay_time, method, note) VALUES (?,?,?,?,?,?,?)',
          [p.id, b.id, Number(p.amount) || 0, nil(p.date), nil(p.time), nil(p.method), nil(p.note)]);
      }
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },
  async remove(pool, id) { await pool.query('DELETE FROM bills WHERE id = ?', [id]); }
};

const assets = {
  async all(pool) {
    const [rows] = await pool.query('SELECT id, data FROM assets');
    return Object.fromEntries(rows.map(r => [r.id, r.data]));
  },
  async save(pool, id, data) {
    if (!/^[a-z0-9_]{1,64}$/i.test(id)) throw new ValidationError('ID asset tidak valid');
    if (!/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/.test(data)) throw new ValidationError('Data gambar tidak valid');
    await pool.query('INSERT INTO assets (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)', [id, data]);
  },
  async remove(pool, id) { await pool.query('DELETE FROM assets WHERE id = ?', [id]); }
};

async function reset(pool) {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const t of ['payments', 'bills', 'customers', 'assets', 'settings']) await conn.query(`DELETE FROM ${t}`);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally { conn.release(); }
}

module.exports = { settings, customers, bills, assets, reset, ValidationError };
