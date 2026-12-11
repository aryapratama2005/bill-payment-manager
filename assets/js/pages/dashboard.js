/* DASHBOARD */
window.Pages = window.Pages || {};
window.Pages.dashboard = (() => {
  const E = U.esc;
  let root;

  function stats() {
    const bills = Store.state.bills;
    const cur = Store.state.settings.currency;
    const today = U.today();
    const month = today.slice(0, 7);
    const s = { total: bills.length, today: 0, month: 0, paid: 0, unpaid: 0, overdue: 0, revenue: 0, outstanding: 0, customers: Store.state.customers.length, other: 0 };
    bills.forEach(b => {
      const c = Calc.compute(b);
      if (b.createdDate === today) s.today++;
      if ((b.createdDate || '').startsWith(month)) s.month++;
      if (b.status === 'LUNAS') s.paid++;
      else if (!['DIBATALKAN', 'REFUND', 'DRAFT'].includes(b.status)) s.unpaid++;
      if (b.status === 'JATUH_TEMPO') s.overdue++;
      if (['DIBATALKAN', 'REFUND', 'DRAFT'].includes(b.status)) return;
      if (b.currency !== cur) { s.other++; return; }
      s.revenue += c.totalPaid;
      s.outstanding += c.sisa;
    });
    return s;
  }

  function card(label, value, cls, sub) {
    return `<div class="stat ${cls || ''}"><span class="stat-label">${label}</span><strong class="stat-value">${value}</strong>${sub ? `<span class="stat-sub">${sub}</span>` : ''}</div>`;
  }

  function billRows(list) {
    if (!list.length) return `<tr><td colspan="9"><div class="empty"><strong>Belum ada bill</strong><span class="muted">Buat bill pertama Anda untuk mulai mencatat transaksi.</span><button class="btn btn-primary" data-new>+ Buat Bill Baru</button></div></td></tr>`;
    return list.map(b => {
      const c = Calc.compute(b);
      return `<tr>
        <td data-label="Nomor Bill"><a href="#" class="link mono" data-view="${b.id}">${E(b.number)}</a></td>
        <td data-label="Customer">${E(b.customer.name)}${b.customer.company ? `<div class="muted small">${E(b.customer.company)}</div>` : ''}</td>
        <td data-label="Jenis"><span class="type-pill ${b.type === 'PAY' ? 'pay' : 'inv'}">${b.type === 'PAY' ? 'Pembayaran' : 'Tagihan'}</span></td>
        <td data-label="Tanggal">${U.fmtDateShort(b.createdDate)}</td>
        <td data-label="Jatuh Tempo">${b.dueDate ? U.fmtDateShort(b.dueDate) : '-'}</td>
        <td data-label="Total" class="num">${U.money(c.grand, b.currency)}</td>
        <td data-label="Sisa" class="num ${c.sisa > 0 ? 'text-danger' : ''}">${U.money(c.sisa, b.currency)}</td>
        <td data-label="Status">${UI.badge(b.status)}</td>
        <td data-label="Action" class="actions"><button class="icon-btn sm" data-menu="${b.id}" aria-label="Aksi">${UI.ICON.dots}</button></td>
      </tr>`;
    }).join('');
  }

  function render(view) {
    root = view;
    const s = stats();
    const cur = Store.state.settings.currency;
    const recent = [...Store.state.bills].sort((a, b) => (b.createdDate + b.createdTime).localeCompare(a.createdDate + a.createdTime) || (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 8);
    view.innerHTML = `
      <div class="page-head">
        <div><h2>Ringkasan</h2><p class="muted">${U.fmtDate(U.today())}</p></div>
        <button class="btn btn-primary" data-new><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Buat Bill Baru</button>
      </div>
      <div class="stats">
        ${card('Total Bill', s.total)}
        ${card('Bill Hari Ini', s.today)}
        ${card('Bill Bulan Ini', s.month)}
        ${card('Bill Lunas', s.paid, 'st-green')}
        ${card('Bill Belum Lunas', s.unpaid, 'st-red')}
        ${card('Bill Jatuh Tempo', s.overdue, 'st-darkred')}
        ${card('Total Pendapatan', U.money(s.revenue, cur), 'wide st-primary', `Pembayaran diterima (${cur})`)}
        ${card('Tagihan Belum Dibayar', U.money(s.outstanding, cur), 'wide st-amber', s.other ? `${s.other} bill mata uang lain tidak dihitung` : `Sisa tagihan (${cur})`)}
        ${card('Total Customer', s.customers)}
      </div>
      <div class="card">
        <div class="card-head">
          <h3>Bill Terbaru</h3>
          <a href="#/history" class="btn btn-ghost sm">Lihat semua</a>
        </div>
        <div class="table-wrap">
          <table class="table responsive">
            <thead><tr><th>Nomor Bill</th><th>Customer</th><th>Jenis Bill</th><th>Tanggal</th><th>Jatuh Tempo</th><th class="num">Total</th><th class="num">Sisa</th><th>Status</th><th></th></tr></thead>
            <tbody>${billRows(recent)}</tbody>
          </table>
        </div>
      </div>`;
    view.addEventListener('click', onClick);
  }

  function onClick(e) {
    if (e.target.closest('[data-new]')) return UI.chooseType();
    const v = e.target.closest('[data-view]');
    if (v) { e.preventDefault(); return BillActions.view(v.dataset.view); }
    const m = e.target.closest('[data-menu]');
    if (m) return BillActions.rowMenu(m, m.dataset.menu);
  }

  return {
    title: 'Dashboard', sub: 'Ringkasan bill & pembayaran',
    render,
    refresh() { if (root) { root.removeEventListener('click', onClick); render(root); } },
    destroy() { if (root) root.removeEventListener('click', onClick); }
  };
})();
