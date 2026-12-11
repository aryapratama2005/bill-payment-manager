/* TEMPLATE BILL */
window.Pages = window.Pages || {};
window.Pages.templates = (() => {
  let root;

  function sampleBill(tpl) {
    const s = Store.state.settings;
    const b = Calc.normalize({
      type: 'INV', number: `INV-${new Date().getFullYear()}-00001`, title: 'INVOICE',
      createdDate: U.today(), createdTime: '16:30', billDate: U.today(), dueDate: U.addDays(U.today(), 4),
      currency: s.currency, status: 'SEBAGIAN', template: tpl, colors: U.clone(s.colors),
      business: { ...U.clone(s.business), name: s.business.name || 'Nama Usaha Anda', tagline: s.business.tagline || 'Tagline usaha', city: s.business.city || 'Jakarta', wa: s.business.wa || '0812-3456-7890', email: s.business.email || 'halo@usaha.id' },
      customer: { name: 'Budi Santoso', company: 'PT Contoh Sejahtera', wa: '0813-0000-1111', email: 'budi@contoh.id', address: 'Jl. Merdeka No. 10, Bandung' },
      inputMode: 'auto',
      items: [
        { name: 'Jasa Pembuatan Website', desc: 'Company profile 5 halaman', qty: '1', unit: 'paket', price: '2500000', discount: '' },
        { name: 'Hosting & Domain', desc: '1 tahun', qty: '1', unit: 'thn', price: '750000', discount: '' },
        { name: 'Maintenance', desc: '', qty: '2', unit: 'bln', price: '250000', discount: '' }
      ],
      amounts: { taxRate: '11', paid: '2000000' },
      paymentMethod: 'TRANSFER', bank: s.bank.number ? U.clone(s.bank) : { name: 'BCA', number: '1234567890', holder: 'Nama Usaha', branch: '' },
      qris: s.qris, showQris: !!s.qris,
      notes: { footer: s.footer, customer: '', instructions: '', terms: '', internal: '' },
      signature: U.clone(s.signature)
    });
    return b;
  }

  function render(view) {
    root = view;
    const cur = Store.state.settings.template;
    view.innerHTML = `
      <div class="page-head"><div><h2>Template Bill</h2><p class="muted">Pilih template default. Template juga bisa diganti per bill tanpa kehilangan data.</p></div></div>
      <div class="tpl-grid">
        ${Object.entries(BillView.TEMPLATES).map(([k, t]) => `
          <div class="card tpl-card ${cur === k ? 'active' : ''}">
            <div class="tpl-thumb"><div class="preview-scaler" data-scaler>${BillView.render(sampleBill(k), { id: 'tpl-' + k })}</div></div>
            <div class="tpl-info">
              <div><strong>${t.name}</strong>${cur === k ? ' <span class="badge badge-paid">Default</span>' : ''}<p class="muted small">${t.desc}</p></div>
              <div class="tpl-btns">
                <button class="btn ${cur === k ? 'btn-ghost' : 'btn-primary'} sm" data-default="${k}" ${cur === k ? 'disabled' : ''}>${cur === k ? 'Sedang dipakai' : 'Jadikan Default'}</button>
                <button class="btn btn-outline sm" data-preview="${k}">Preview</button>
              </div>
            </div>
          </div>`).join('')}
      </div>`;
    view.querySelectorAll('[data-scaler]').forEach(s => BillActions.fitPreview(s));
    view.addEventListener('click', onClick);
  }

  function onClick(e) {
    const d = e.target.closest('[data-default]');
    if (d) {
      Store.state.settings.template = d.dataset.default;
      Store.saveSettings();
      UI.toast(`Template default: ${BillView.TEMPLATES[d.dataset.default].name}`);
      root.removeEventListener('click', onClick);
      return render(root);
    }
    const p = e.target.closest('[data-preview]');
    if (p) {
      const m = UI.modal({ title: BillView.TEMPLATES[p.dataset.preview].name, size: 'xl', body: `<div class="view-preview"><div class="preview-scaler" data-scaler>${BillView.render(sampleBill(p.dataset.preview), { id: 'tpl-modal' })}</div></div>` });
      BillActions.fitPreview(m.el.querySelector('[data-scaler]'));
    }
  }

  return {
    title: 'Template', sub: '5 desain bill siap pakai',
    render,
    destroy() { if (root) root.removeEventListener('click', onClick); }
  };
})();
