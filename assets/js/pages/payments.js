/* PAYMENT HISTORY — semua pembayaran dari seluruh bill */
window.Pages = window.Pages || {};
window.Pages.payments = (() => {
  const E = U.esc;
  let root;
  const f = { q: '', month: '', year: '', method: '' };

  function allPayments() {
    const out = [];
    Store.state.bills.forEach(b => {
      (b.payments || []).forEach((p, i) => out.push({ ...p, idx: i + 1, bill: b }));
      // bill pembayaran lunas tanpa log -> tampilkan sebagai 1 pembayaran
      if ((!b.payments || !b.payments.length) && b.status === 'LUNAS') {
        const c = Calc.compute(b);
        if (c.totalPaid > 0) out.push({ id: 'auto_' + b.id, amount: c.totalPaid, date: b.payDate || b.createdDate, time: b.payTime || b.createdTime, method: b.paymentMethod, note: 'Pelunasan', idx: 1, bill: b, auto: true });
      }
    });
    return out.sort((a, b) => ((b.date || '') + (b.time || '')).localeCompare((a.date || '') + (a.time || '')));
  }

  function renderList() {
    const s = f.q.trim().toLowerCase();
    const list = allPayments().filter(p => {
      if (s && ![p.bill.number, p.bill.customer.name, p.bill.customer.wa, p.bill.customer.email, p.note].join(' ').toLowerCase().includes(s)) return false;
      if (f.month && (p.date || '').slice(5, 7) !== f.month) return false;
      if (f.year && (p.date || '').slice(0, 4) !== f.year) return false;
      if (f.method && p.method !== f.method) return false;
      return true;
    });
    const cur = Store.state.settings.currency;
    const total = list.reduce((a, p) => a + (p.bill.currency === cur ? (U.parseMoney(p.amount, cur) || Number(p.amount) || 0) : 0), 0);
    const tz = Store.state.settings.tz;
    root.querySelector('[data-sum]').innerHTML = `<span>${list.length} pembayaran</span><span>Total diterima: <strong>${U.money(total, cur)}</strong></span>`;
    root.querySelector('[data-list]').innerHTML = list.length ? list.map(p => `
      <div class="pay-card">
        <div class="pay-card-main">
          <div class="pay-card-title"><strong>Pembayaran ${p.idx}</strong> <span class="muted">·</span> <a href="#" class="link mono" data-view="${p.bill.id}">${E(p.bill.number)}</a> ${UI.badge(p.bill.status)}</div>
          <div class="pay-card-meta">
            <span><em>Customer</em>${E(p.bill.customer.name)}</span>
            <span><em>Tanggal</em>${U.fmtDate(p.date)}</span>
            <span><em>Jam</em>${E(U.fmtTime(p.time, tz))}</span>
            <span><em>Metode</em>${E(U.METHODS[p.method] || p.method || '-')}</span>
          </div>
          ${p.note ? `<div class="muted small">${E(p.note)}</div>` : ''}
        </div>
        <div class="pay-card-amt">${U.money(p.amount, p.bill.currency)}</div>
      </div>`).join('') : `<div class="empty"><strong>Belum ada pembayaran</strong><span class="muted">Catat pembayaran lewat tombol <b>Add Payment</b> atau <b>Mark as Paid</b> di Riwayat Bill.</span></div>`;
  }

  function render(view) {
    root = view;
    const years = [...new Set(allPayments().map(p => (p.date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    view.innerHTML = `
      <div class="page-head"><div><h2>Payment History</h2><p class="muted">Seluruh pembayaran yang tercatat, termasuk pembayaran sebagian.</p></div></div>
      <div class="card">
        <div class="filters">
          <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" data-f="q" placeholder="Cari nomor bill, customer..." value="${E(f.q)}"></div>
          <select data-f="month"><option value="">Semua bulan</option>${U.MONTHS.map((m, i) => `<option value="${U.pad(i + 1)}" ${f.month === U.pad(i + 1) ? 'selected' : ''}>${m}</option>`).join('')}</select>
          <select data-f="year"><option value="">Semua tahun</option>${years.map(y => `<option ${f.year === y ? 'selected' : ''}>${y}</option>`).join('')}</select>
          <select data-f="method"><option value="">Semua metode</option>${Object.entries(U.METHODS).map(([k, v]) => `<option value="${k}" ${f.method === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </div>
        <div class="foot-sum pad" data-sum></div>
        <div class="pay-cards" data-list></div>
      </div>`;
    renderList();
    view.addEventListener('input', onInput);
    view.addEventListener('click', onClick);
  }
  const onInput = U.debounce(e => { const k = e.target.dataset.f; if (!k) return; f[k] = e.target.value; renderList(); }, 120);
  function onClick(e) {
    const v = e.target.closest('[data-view]');
    if (v) { e.preventDefault(); BillActions.view(v.dataset.view); }
  }

  return {
    title: 'Payment History', sub: 'Riwayat pembayaran masuk',
    render,
    refresh() { if (root) renderList(); },
    destroy() { if (root) { root.removeEventListener('input', onInput); root.removeEventListener('click', onClick); } }
  };
})();
