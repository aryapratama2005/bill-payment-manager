/* RIWAYAT BILL — search, filter, aksi */
window.Pages = window.Pages || {};
window.Pages.history = (() => {
  const E = U.esc;
  let root;
  const f = { q: '', date: '', month: '', year: '', status: '', type: '', customer: '', currency: '' };
  let page = 1;
  const PER = 20;

  function filtered() {
    const q = f.q.trim().toLowerCase();
    return Store.state.bills.filter(b => {
      if (q) {
        const hay = [b.number, b.customer.name, b.customer.company, b.customer.wa, b.customer.phone, b.customer.email, b.ref, b.po].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (f.date && b.createdDate !== f.date) return false;
      if (f.month && (b.createdDate || '').slice(5, 7) !== f.month) return false;
      if (f.year && (b.createdDate || '').slice(0, 4) !== f.year) return false;
      if (f.status && b.status !== f.status) return false;
      if (f.type && b.type !== f.type) return false;
      if (f.customer && b.customerId !== f.customer) return false;
      if (f.currency && b.currency !== f.currency) return false;
      return true;
    }).sort((a, b) => (b.createdDate + b.createdTime).localeCompare(a.createdDate + a.createdTime) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  function rows(list) {
    const tz = Store.state.settings.tz;
    if (!list.length) return `<tr><td colspan="12"><div class="empty"><strong>Tidak ada bill</strong><span class="muted">${Store.state.bills.length ? 'Tidak ada bill yang cocok dengan pencarian / filter.' : 'Belum ada bill tersimpan.'}</span></div></td></tr>`;
    return list.map(b => {
      const c = Calc.compute(b);
      return `<tr>
        <td data-label="No Bill"><a href="#" class="link mono" data-view="${b.id}">${E(b.number)}</a></td>
        <td data-label="Customer">${E(b.customer.name)}${b.customer.wa ? `<div class="muted small">${E(b.customer.wa)}</div>` : ''}</td>
        <td data-label="Jenis"><span class="type-pill ${b.type === 'PAY' ? 'pay' : 'inv'}">${b.type === 'PAY' ? 'Pembayaran' : 'Tagihan'}</span></td>
        <td data-label="Tanggal">${U.fmtDateShort(b.createdDate)}</td>
        <td data-label="Jam">${E(U.fmtTime(b.createdTime, tz))}</td>
        <td data-label="Jatuh Tempo">${b.dueDate ? U.fmtDateShort(b.dueDate) : '-'}</td>
        <td data-label="Total" class="num">${U.money(c.grand, b.currency)}</td>
        <td data-label="Sudah Dibayar" class="num">${U.money(c.totalPaid, b.currency)}</td>
        <td data-label="Sisa" class="num ${c.sisa > 0 ? 'text-danger' : ''}">${U.money(c.sisa, b.currency)}</td>
        <td data-label="Status">${UI.badge(b.status)}</td>
        <td data-label="Action" class="actions">
          <button class="btn btn-ghost sm hide-sm" data-edit="${b.id}">Edit</button>
          <button class="icon-btn sm" data-menu="${b.id}" aria-label="Aksi">${UI.ICON.dots}</button>
        </td>
      </tr>`;
    }).join('');
  }

  function renderTable() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER));
    if (page > pages) page = pages;
    const slice = list.slice((page - 1) * PER, page * PER);
    root.querySelector('[data-tbody]').innerHTML = rows(slice);
    // total ringkas
    const cur = Store.state.settings.currency;
    let tot = 0, paid = 0, sisa = 0;
    list.forEach(b => { if (b.currency !== cur || ['DIBATALKAN', 'REFUND'].includes(b.status)) return; const c = Calc.compute(b); tot += c.grand; paid += c.totalPaid; sisa += c.sisa; });
    root.querySelector('[data-foot]').innerHTML = `
      <span>${list.length} bill</span>
      <span>Total: <strong>${U.money(tot, cur)}</strong></span>
      <span>Dibayar: <strong>${U.money(paid, cur)}</strong></span>
      <span>Sisa: <strong class="text-danger">${U.money(sisa, cur)}</strong></span>`;
    root.querySelector('[data-pager]').innerHTML = pages > 1 ? `
      <button class="btn btn-ghost sm" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹ Sebelumnya</button>
      <span class="muted small">Halaman ${page} / ${pages}</span>
      <button class="btn btn-ghost sm" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Berikutnya ›</button>` : '';
  }

  function render(view, params) {
    root = view;
    if (params && params.customer) { Object.keys(f).forEach(k => { f[k] = ''; }); f.customer = params.customer; }
    const years = [...new Set(Store.state.bills.map(b => (b.createdDate || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    if (!years.includes(String(new Date().getFullYear()))) years.unshift(String(new Date().getFullYear()));
    view.innerHTML = `
      <div class="page-head">
        <div><h2>Riwayat Bill</h2><p class="muted">Semua bill pembayaran & tagihan yang tersimpan.</p></div>
        <button class="btn btn-primary" data-new><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Buat Bill Baru</button>
      </div>
      <div class="card">
        <div class="filters">
          <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="search" data-f="q" value="${E(f.q)}" placeholder="Cari nomor bill, customer, WhatsApp, email..."></div>
          <input type="date" data-f="date" value="${E(f.date)}" title="Tanggal">
          <select data-f="month"><option value="">Semua bulan</option>${U.MONTHS.map((m, i) => `<option value="${U.pad(i + 1)}" ${f.month === U.pad(i + 1) ? 'selected' : ''}>${m}</option>`).join('')}</select>
          <select data-f="year"><option value="">Semua tahun</option>${years.map(y => `<option ${f.year === y ? 'selected' : ''}>${y}</option>`).join('')}</select>
          <select data-f="status"><option value="">Semua status</option>${Object.entries(U.STATUS).map(([k, v]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
          <select data-f="type"><option value="">Semua jenis</option><option value="PAY" ${f.type === 'PAY' ? 'selected' : ''}>Bill Pembayaran</option><option value="INV" ${f.type === 'INV' ? 'selected' : ''}>Tagihan / Invoice</option></select>
          <select data-f="customer"><option value="">Semua customer</option>${Store.state.customers.map(c => `<option value="${c.id}" ${f.customer === c.id ? 'selected' : ''}>${E(c.name)}</option>`).join('')}</select>
          <select data-f="currency"><option value="">Semua mata uang</option>${Object.keys(U.CURRENCIES).map(c => `<option ${f.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          <button class="btn btn-ghost sm" data-reset>Reset filter</button>
        </div>
        <div class="table-wrap">
          <table class="table responsive">
            <thead><tr><th>No Bill</th><th>Customer</th><th>Jenis</th><th>Tanggal</th><th>Jam</th><th>Jatuh Tempo</th><th class="num">Total</th><th class="num">Sudah Dibayar</th><th class="num">Sisa</th><th>Status</th><th>Action</th></tr></thead>
            <tbody data-tbody></tbody>
          </table>
        </div>
        <div class="table-foot"><div class="foot-sum" data-foot></div><div class="pager" data-pager></div></div>
      </div>`;
    renderTable();
    view.addEventListener('input', onInput);
    view.addEventListener('click', onClick);
  }

  const onInput = U.debounce(e => {
    const k = e.target.dataset.f;
    if (!k) return;
    f[k] = e.target.value;
    page = 1;
    renderTable();
  }, 120);

  function onClick(e) {
    if (e.target.closest('[data-new]')) return UI.chooseType();
    const v = e.target.closest('[data-view]'); if (v) { e.preventDefault(); return BillActions.view(v.dataset.view); }
    const ed = e.target.closest('[data-edit]'); if (ed) return App.go('create?id=' + ed.dataset.edit);
    const m = e.target.closest('[data-menu]'); if (m) return BillActions.rowMenu(m, m.dataset.menu);
    const p = e.target.closest('[data-page]'); if (p) { page = +p.dataset.page; return renderTable(); }
    if (e.target.closest('[data-reset]')) {
      Object.keys(f).forEach(k => { f[k] = ''; });
      page = 1;
      root.querySelectorAll('[data-f]').forEach(el => { el.value = ''; });
      renderTable();
    }
  }

  return {
    title: 'Riwayat Bill', sub: 'Cari, filter & kelola bill',
    render,
    refresh() { if (root) renderTable(); },
    destroy() { if (root) { root.removeEventListener('input', onInput); root.removeEventListener('click', onClick); } }
  };
})();
