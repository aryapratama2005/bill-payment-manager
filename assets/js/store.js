/* =========================================================
   STORE — lapisan penyimpanan data
   Driver 'local' = localStorage, driver 'api' = backend (PHP/Node + MySQL)
   ========================================================= */
const Store = (() => {
  const KEYS = { settings: 'bpm_settings', customers: 'bpm_customers', bills: 'bpm_bills', assets: 'bpm_assets' };

  const DEFAULT_NOTES = {
    PAY: {
      title: 'PEMBAYARAN BERHASIL',
      text: 'Terima kasih atas pembayaran Anda. Pembayaran telah kami terima dan transaksi berhasil dicatat. Simpan bill ini sebagai bukti pembayaran.'
    },
    INV: {
      title: 'TAGIHAN PEMBAYARAN',
      text: 'Mohon melakukan pembayaran sesuai nominal yang tertera pada bill sebelum tanggal jatuh tempo. Terima kasih atas kepercayaan Anda.'
    },
    OVERDUE: {
      title: 'TAGIHAN JATUH TEMPO',
      text: 'Tagihan ini telah melewati tanggal jatuh tempo. Mohon segera melakukan pembayaran atau menghubungi kami untuk informasi lebih lanjut.'
    }
  };

  function defaultSettings() {
    return {
      theme: 'light',
      business: {
        logo: '', name: '', tagline: '', owner: '', address: '', city: '', province: '', zip: '', country: 'Indonesia',
        wa: '', phone: '', email: '', website: '', instagram: ''
      },
      bank: { name: '', number: '', holder: '', branch: '' },
      ewallet: { provider: 'DANA', providerOther: '', number: '', holder: '' },
      qris: '',
      showQris: true,
      paymentMethod: 'TRANSFER',
      colors: { primary: '#1d4ed8', secondary: '#0f172a', accent: '#f59e0b' },
      template: 'blue',
      taxRate: 0,
      footer: 'Terima kasih telah berbisnis dengan kami.',
      terms: '',
      instructions: '',
      currency: 'IDR',
      tz: 'WIB',
      dueDays: 4,
      autoDownload: false,
      autoFormat: 'png',
      paper: 'A4',
      signature: { name: '', title: '', sign: '', stamp: '', showSign: false, showStamp: false },
      notes: U.clone(DEFAULT_NOTES),
      counters: {}
    };
  }

  const state = { settings: defaultSettings(), customers: [], bills: [], assets: {} };
  const cfg = window.BPM_CONFIG || { driver: 'local' };
  const driver = cfg.driver === 'api' ? 'api' : 'local';

  /* ---------- merge default (untuk data lama) ---------- */
  function deepMerge(base, extra) {
    if (!extra || typeof extra !== 'object') return base;
    const out = Array.isArray(base) ? [...base] : { ...base };
    for (const k of Object.keys(extra)) {
      const v = extra[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') out[k] = deepMerge(base[k], v);
      else out[k] = v;
    }
    return out;
  }

  /* ---------- LOCAL DRIVER ---------- */
  function readLS(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function writeLS(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(e);
      UI && UI.toast && UI.toast('Penyimpanan penuh. Hapus bill lama atau gunakan gambar lebih kecil.', 'error');
      return false;
    }
  }

  /* ---------- API DRIVER ---------- */
  async function api(action, payload) {
    const url = cfg.apiBase + (cfg.apiBase.includes('?') ? '&' : '?') + 'action=' + encodeURIComponent(action);
    const res = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined
    });
    const json = await res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid' }));
    if (!res.ok || json.ok === false) throw new Error(json.error || ('HTTP ' + res.status));
    return json.data;
  }
  function apiSync(action, payload) {
    if (driver !== 'api') return Promise.resolve();
    return api(action, payload).catch(err => {
      console.error(err);
      UI.toast('Gagal sinkron ke server: ' + err.message, 'error');
    });
  }

  async function load() {
    if (driver === 'api') {
      try {
        const data = await api('bootstrap');
        state.settings = deepMerge(defaultSettings(), data.settings || {});
        state.customers = data.customers || [];
        state.bills = data.bills || [];
        state.assets = data.assets || {};
      } catch (e) {
        console.error(e);
        alert('Tidak dapat terhubung ke server API (' + e.message + '). Aplikasi memakai data lokal.');
        loadLocal();
      }
    } else {
      loadLocal();
    }
  }
  function loadLocal() {
    state.settings = deepMerge(defaultSettings(), readLS(KEYS.settings, {}));
    state.customers = readLS(KEYS.customers, []);
    state.bills = readLS(KEYS.bills, []);
    state.assets = readLS(KEYS.assets, {});
  }

  /* ---------- ASSETS (gambar) ---------- */
  function hash(str) {
    let h1 = 0x811c9dc5, h2 = 0;
    for (let i = 0; i < str.length; i += 1) {
      h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 16777619);
      h2 = (h2 + str.charCodeAt(i) * (i + 1)) | 0;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + str.length.toString(36);
  }
  /** Simpan dataURL -> mengembalikan referensi "asset:xxx" */
  function putImage(dataURL) {
    if (!dataURL) return '';
    if (dataURL.startsWith('asset:')) return dataURL;
    const id = 'img_' + hash(dataURL);
    if (!state.assets[id]) {
      state.assets[id] = dataURL;
      persistAssets([id]);
    }
    return 'asset:' + id;
  }
  function img(ref) {
    if (!ref) return '';
    if (ref.startsWith('asset:')) return state.assets[ref.slice(6)] || '';
    return ref;
  }
  function persistAssets(newIds) {
    if (driver === 'local') writeLS(KEYS.assets, state.assets);
    else (newIds || []).forEach(id => apiSync('saveAsset', { id, data: state.assets[id] }));
  }
  /** Hapus gambar yang sudah tidak dipakai */
  function gcAssets() {
    const used = new Set();
    const walk = o => {
      if (!o) return;
      if (typeof o === 'string') { if (o.startsWith('asset:')) used.add(o.slice(6)); return; }
      if (typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(state.settings); walk(state.bills);
    let changed = false;
    Object.keys(state.assets).forEach(id => {
      if (!used.has(id)) {
        delete state.assets[id]; changed = true;
        if (driver === 'api') apiSync('deleteAsset', { id });
      }
    });
    if (changed && driver === 'local') writeLS(KEYS.assets, state.assets);
  }

  /* ---------- SETTINGS ---------- */
  function saveSettings() {
    if (driver === 'local') writeLS(KEYS.settings, state.settings);
    else {
      // tema tetap disimpan lokal agar tidak berkedip
      try { localStorage.setItem(KEYS.settings, JSON.stringify({ theme: state.settings.theme })); } catch (e) {}
      apiSync('saveSettings', state.settings);
    }
  }

  /* ---------- NOMOR BILL ---------- */
  function nextNumber(type, year) {
    year = year || new Date().getFullYear();
    const prefix = `${type}-${year}-`;
    let max = 0;
    state.bills.forEach(b => {
      if (b.number && b.number.startsWith(prefix)) {
        const n = parseInt(b.number.slice(prefix.length), 10);
        if (!isNaN(n) && n > max) max = n;
      }
    });
    const counter = (state.settings.counters || {})[prefix] || 0;
    return prefix + U.pad(Math.max(max, counter) + 1, 5);
  }
  function commitNumber(number) {
    const m = /^(PAY|INV)-(\d{4})-(\d+)$/.exec(number || '');
    if (!m) return;
    const prefix = `${m[1]}-${m[2]}-`;
    const n = parseInt(m[3], 10);
    state.settings.counters = state.settings.counters || {};
    if ((state.settings.counters[prefix] || 0) < n) {
      state.settings.counters[prefix] = n;
      saveSettings();
    }
  }
  function numberExists(number, exceptId) {
    return state.bills.some(b => b.number === number && b.id !== exceptId);
  }

  /* ---------- BILLS ---------- */
  /** ringkasan angka untuk kolom index di database */
  function withSummary(bill) {
    const c = Calc.compute(bill);
    return { ...bill, _summary: { grand: c.grand, paid: c.totalPaid, balance: c.sisa } };
  }
  function getBill(id) { return state.bills.find(b => b.id === id); }
  function saveBill(bill) {
    bill.updatedAt = new Date().toISOString();
    const idx = state.bills.findIndex(b => b.id === bill.id);
    if (idx > -1) state.bills[idx] = bill;
    else { bill.createdAt = bill.createdAt || bill.updatedAt; state.bills.unshift(bill); }
    commitNumber(bill.number);
    if (driver === 'local') writeLS(KEYS.bills, state.bills);
    else apiSync('saveBill', withSummary(bill));
    return bill;
  }
  function deleteBill(id) {
    state.bills = state.bills.filter(b => b.id !== id);
    if (driver === 'local') writeLS(KEYS.bills, state.bills);
    else apiSync('deleteBill', { id });
    gcAssets();
  }
  function saveAllBills() {
    if (driver === 'local') writeLS(KEYS.bills, state.bills);
    else state.bills.forEach(b => apiSync('saveBill', withSummary(b)));
  }

  /* ---------- CUSTOMERS ---------- */
  function getCustomer(id) { return state.customers.find(c => c.id === id); }
  function saveCustomer(c) {
    c.updatedAt = new Date().toISOString();
    if (!c.id) c.id = U.uid('cus');
    const idx = state.customers.findIndex(x => x.id === c.id);
    if (idx > -1) state.customers[idx] = c;
    else { c.createdAt = c.updatedAt; state.customers.unshift(c); }
    if (driver === 'local') writeLS(KEYS.customers, state.customers);
    else apiSync('saveCustomer', c);
    return c;
  }
  function deleteCustomer(id) {
    state.customers = state.customers.filter(c => c.id !== id);
    if (driver === 'local') writeLS(KEYS.customers, state.customers);
    else apiSync('deleteCustomer', { id });
  }
  /** cari customer yang sama (id, atau nama + WA/email) */
  function findSameCustomer(c) {
    if (c.id && getCustomer(c.id)) return getCustomer(c.id);
    const name = (c.name || '').trim().toLowerCase();
    return state.customers.find(x => (x.name || '').trim().toLowerCase() === name &&
      ((x.wa || '') === (c.wa || '') || (x.email || '').toLowerCase() === (c.email || '').toLowerCase()));
  }

  /* ---------- BACKUP ---------- */
  function exportData() {
    return {
      app: 'Bill & Payment Manager', version: 1, exportedAt: new Date().toISOString(),
      settings: state.settings, customers: state.customers, bills: state.bills, assets: state.assets
    };
  }
  async function importData(data) {
    if (!data || !Array.isArray(data.bills) || !Array.isArray(data.customers)) throw new Error('Format file backup tidak dikenali');
    state.settings = deepMerge(defaultSettings(), data.settings || {});
    state.customers = data.customers;
    state.bills = data.bills;
    state.assets = data.assets || {};
    if (driver === 'local') {
      writeLS(KEYS.settings, state.settings); writeLS(KEYS.customers, state.customers);
      writeLS(KEYS.bills, state.bills); writeLS(KEYS.assets, state.assets);
    } else {
      await api('import', exportData());
    }
  }
  async function resetAll() {
    state.settings = defaultSettings(); state.customers = []; state.bills = []; state.assets = {};
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    if (driver === 'api') await api('reset', {});
  }

  function storageUsage() {
    if (driver !== 'local') return 'Server: ' + cfg.apiBase;
    let total = 0;
    Object.values(KEYS).forEach(k => { total += (localStorage.getItem(k) || '').length; });
    return `Lokal · ${(total / 1024).toFixed(0)} KB terpakai`;
  }

  return {
    state, driver, DEFAULT_NOTES, defaultSettings, load, saveSettings, putImage, img, gcAssets,
    nextNumber, numberExists, getBill, saveBill, deleteBill, saveAllBills,
    getCustomer, saveCustomer, deleteCustomer, findSameCustomer,
    exportData, importData, resetAll, storageUsage
  };
})();
