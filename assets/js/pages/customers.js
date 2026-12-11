/* CUSTOMER MANAGEMENT */
window.Pages = window.Pages || {};
window.Pages.customers = (() => {
  const E = U.esc;
  let root, q = '';

  function billsOf(c) {
    return Store.state.bills.filter(b => b.customerId === c.id);
  }
  function statsOf(c) {
    const bills = billsOf(c);
    const cur = Store.state.settings.currency;
    let total = 0;
    bills.forEach(b => { if (b.currency === cur && !['DIBATALKAN', 'REFUND'].includes(b.status)) total += Calc.compute(b).grand; });
    const last = bills.slice().sort((a, b) => (b.createdDate + b.createdTime).localeCompare(a.createdDate + a.createdTime))[0];
    return { count: bills.length, total, last };
  }

  function renderTable() {
    const s = q.trim().toLowerCase();
    const list = Store.state.customers.filter(c => !s || [c.name, c.company, c.wa, c.phone, c.email].join(' ').toLowerCase().includes(s));
    const cur = Store.state.settings.currency;
    root.querySelector('[data-tbody]').innerHTML = list.length ? list.map(c => {
      const st = statsOf(c);
      return `<tr>
        <td data-label="Nama"><a href="#" class="link" data-view="${c.id}"><strong>${E(c.name)}</strong></a>${c.company ? `<div class="muted small">${E(c.company)}</div>` : ''}</td>
        <td data-label="WhatsApp">${E(c.wa) || '-'}</td>
        <td data-label="Email">${E(c.email) || '-'}</td>
        <td data-label="Total Bill" class="num">${st.count}</td>
        <td data-label="Total Transaksi" class="num">${U.money(st.total, cur)}</td>
        <td data-label="Bill Terakhir">${st.last ? `<a href="#" class="link mono" data-bill="${st.last.id}">${E(st.last.number)}</a><div class="muted small">${U.fmtDateShort(st.last.createdDate)}</div>` : '-'}</td>
        <td data-label="Action" class="actions">
          <button class="btn btn-ghost sm" data-view="${c.id}">View</button>
          <button class="btn btn-ghost sm" data-edit="${c.id}">Edit</button>
          <button class="btn btn-ghost sm text-danger" data-del="${c.id}">Delete</button>
        </td>
      </tr>`;
    }).join('') : `<tr><td colspan="7"><div class="empty"><strong>${Store.state.customers.length ? 'Tidak ditemukan' : 'Belum ada customer'}</strong><span class="muted">Customer otomatis tersimpan saat Anda menyimpan bill, atau tambahkan manual.</span></div></td></tr>`;
  }

  function render(view) {
    root = view;
    view.innerHTML = `
      <div class="page-head">
        <div><h2>Customer</h2><p class="muted">Kelola data customer yang bisa dipilih kembali saat membuat bill.</p></div>
        <button class="btn btn-primary" data-add><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Tambah Customer</button>
      </div>
      <div class="card">
        <div class="filters"><div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" data-q value="${E(q)}" placeholder="Cari nama, perusahaan, WhatsApp, email..."></div></div>
        <div class="table-wrap">
          <table class="table responsive">
            <thead><tr><th>Nama</th><th>WhatsApp</th><th>Email</th><th class="num">Total Bill</th><th class="num">Total Transaksi</th><th>Bill Terakhir</th><th>Action</th></tr></thead>
            <tbody data-tbody></tbody>
          </table>
        </div>
      </div>`;
    renderTable();
    view.addEventListener('click', onClick);
    view.addEventListener('input', onInput);
  }
  const onInput = U.debounce(e => { if (e.target.dataset.q !== undefined) { q = e.target.value; renderTable(); } }, 120);

  function form(c) {
    c = c || { name: '', company: '', wa: '', phone: '', email: '', address: '', city: '', province: '', country: '', note: '' };
    const fld = (k, l, t = 'text', span) => `<div class="field ${span ? 'span-2' : ''}"><label>${l}${k === 'name' ? ' <span class="req">*</span>' : ''}</label><input type="${t}" name="${k}" value="${E(c[k] || '')}"><div class="field-error" data-err="${k}"></div></div>`;
    const m = UI.modal({
      title: c.id ? 'Edit Customer' : 'Tambah Customer', size: 'md',
      body: `<form class="form-grid" novalidate>
        ${fld('name', 'Nama Customer')}${fld('company', 'Nama Perusahaan')}
        ${fld('wa', 'WhatsApp', 'tel')}${fld('phone', 'Telepon', 'tel')}
        ${fld('email', 'Email', 'email', true)}
        <div class="field span-2"><label>Alamat</label><textarea name="address" rows="2">${E(c.address || '')}</textarea></div>
        ${fld('city', 'Kota')}${fld('province', 'Provinsi')}${fld('country', 'Negara')}
        <div class="field span-2"><label>Catatan Customer</label><textarea name="note" rows="2">${E(c.note || '')}</textarea></div>
      </form>`,
      footer: '<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-ok>Simpan Customer</button>'
    });
    const fm = m.el.querySelector('form');
    const ok = () => {
      const data = Object.fromEntries(new FormData(fm).entries());
      if (!data.name.trim()) { m.el.querySelector('[data-err="name"]').textContent = 'Nama customer wajib diisi'; fm.name.focus(); return; }
      if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { m.el.querySelector('[data-err="email"]').textContent = 'Format email tidak valid'; return; }
      const saved = Store.saveCustomer({ ...c, ...data, name: data.name.trim() });
      // perbarui snapshot nama di bill terkait
      m.close();
      UI.toast(c.id ? 'Customer diperbarui' : 'Customer ditambahkan');
      renderTable();
      return saved;
    };
    fm.addEventListener('submit', e => { e.preventDefault(); ok(); });
    m.el.querySelector('[data-ok]').addEventListener('click', ok);
    setTimeout(() => fm.name.focus(), 50);
  }

  function view(id) {
    const c = Store.getCustomer(id);
    if (!c) return;
    const bills = billsOf(c).sort((a, b) => (b.createdDate + b.createdTime).localeCompare(a.createdDate + a.createdTime));
    const st = statsOf(c);
    const cur = Store.state.settings.currency;
    let sisa = 0; bills.forEach(b => { if (b.currency === cur && !['DIBATALKAN', 'REFUND'].includes(b.status)) sisa += Calc.compute(b).sisa; });
    const m = UI.modal({
      title: E(c.name), size: 'lg',
      body: `
        <div class="cus-view">
          <div class="card-lite">
            ${c.company ? `<div class="kv"><span>Perusahaan</span><strong>${E(c.company)}</strong></div>` : ''}
            <div class="kv"><span>WhatsApp</span><strong>${E(c.wa) || '-'}</strong></div>
            <div class="kv"><span>Telepon</span><strong>${E(c.phone) || '-'}</strong></div>
            <div class="kv"><span>Email</span><strong>${E(c.email) || '-'}</strong></div>
            <div class="kv"><span>Alamat</span><strong>${E([c.address, c.city, c.province, c.country].filter(Boolean).join(', ')) || '-'}</strong></div>
            ${c.note ? `<div class="kv"><span>Catatan</span><strong>${U.nl2br(c.note)}</strong></div>` : ''}
          </div>
          <div class="mini-stats">
            <div><span class="muted small">Total Bill</span><strong>${st.count}</strong></div>
            <div><span class="muted small">Total Transaksi</span><strong>${U.money(st.total, cur)}</strong></div>
            <div><span class="muted small">Sisa Tagihan</span><strong class="text-danger">${U.money(sisa, cur)}</strong></div>
          </div>
        </div>
        <h4 class="mt">Bill Customer</h4>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>No Bill</th><th>Tanggal</th><th class="num">Total</th><th class="num">Sisa</th><th>Status</th></tr></thead>
          <tbody>${bills.length ? bills.map(b => { const cc = Calc.compute(b); return `<tr><td><a href="#" class="link mono" data-bill="${b.id}">${E(b.number)}</a></td><td>${U.fmtDateShort(b.createdDate)}</td><td class="num">${U.money(cc.grand, b.currency)}</td><td class="num">${U.money(cc.sisa, b.currency)}</td><td>${UI.badge(b.status)}</td></tr>`; }).join('') : '<tr><td colspan="5" class="muted">Belum ada bill.</td></tr>'}</tbody>
        </table></div>`,
      footer: `<button class="btn btn-ghost" data-close>Tutup</button><button class="btn btn-outline" data-e>Edit</button><button class="btn btn-primary" data-newbill>Buat Bill untuk Customer Ini</button>`
    });
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-bill]');
      if (b) { e.preventDefault(); m.close(); BillActions.view(b.dataset.bill); }
      if (e.target.closest('[data-e]')) { m.close(); form(c); }
      if (e.target.closest('[data-newbill]')) {
        m.close();
        sessionStorage.setItem('bpm_prefill_customer', c.id);
        UI.chooseType();
      }
    });
  }

  async function del(id) {
    const c = Store.getCustomer(id);
    if (!c) return;
    const n = billsOf(c).length;
    const ok = await UI.confirm({ title: 'Hapus Customer?', message: `${c.name} akan dihapus dari daftar customer.${n ? ` ${n} bill terkait tetap tersimpan.` : ''}`, okText: 'Hapus', danger: true });
    if (!ok) return;
    Store.deleteCustomer(id);
    UI.toast('Customer dihapus');
    renderTable();
  }

  function onClick(e) {
    if (e.target.closest('[data-add]')) return form();
    const v = e.target.closest('[data-view]'); if (v) { e.preventDefault(); return view(v.dataset.view); }
    const ed = e.target.closest('[data-edit]'); if (ed) return form(Store.getCustomer(ed.dataset.edit));
    const d = e.target.closest('[data-del]'); if (d) return del(d.dataset.del);
    const b = e.target.closest('[data-bill]'); if (b) { e.preventDefault(); return BillActions.view(b.dataset.bill); }
  }

  return {
    title: 'Customer', sub: 'Manajemen data customer',
    render,
    refresh() { if (root) renderTable(); },
    destroy() { if (root) { root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); } }
  };
})();
