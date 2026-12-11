/* =========================================================
   EDITOR — Buat / Edit Bill dengan Live Preview
   ========================================================= */
window.Pages = window.Pages || {};
window.Pages.create = (() => {
  const E = U.esc;
  let root, bill, isNew, dirty = false, saveBizDefault = false, fitFn = null;
  let previewTimer = null;

  /* ---------- helper path ---------- */
  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  function set(o, p, v) {
    const ks = p.split('.');
    let t = o;
    ks.slice(0, -1).forEach(k => { if (t[k] == null) t[k] = {}; t = t[k]; });
    t[ks[ks.length - 1]] = v;
  }

  /* ---------- field builders ---------- */
  function input(path, label, opts = {}) {
    const v = get(bill, path) ?? '';
    const type = opts.type || 'text';
    const cls = opts.span ? `span-${opts.span}` : '';
    return `<div class="field ${cls}">
      <label for="f-${path}">${label}${opts.req ? ' <span class="req">*</span>' : ''}</label>
      <input id="f-${path}" type="${type}" data-bind="${path}" value="${E(v)}" ${opts.ph ? `placeholder="${E(opts.ph)}"` : ''} ${opts.attr || ''}>
      ${opts.help ? `<div class="hint">${opts.help}</div>` : ''}
      <div class="field-error" data-err="${path}"></div>
    </div>`;
  }
  function textarea(path, label, opts = {}) {
    const v = get(bill, path) ?? '';
    return `<div class="field ${opts.span ? 'span-' + opts.span : ''}">
      <label for="f-${path}">${label}</label>
      <textarea id="f-${path}" data-bind="${path}" rows="${opts.rows || 3}" ${opts.ph ? `placeholder="${E(opts.ph)}"` : ''}>${E(v)}</textarea>
      ${opts.help ? `<div class="hint">${opts.help}</div>` : ''}
    </div>`;
  }
  function money(path, label, opts = {}) {
    const v = get(bill, path) ?? '';
    const sym = U.CURRENCIES[bill.currency].symbol;
    return `<div class="field ${opts.span ? 'span-' + opts.span : ''}">
      <label for="f-${path}">${label}${opts.req ? ' <span class="req">*</span>' : ''}</label>
      <div class="money-input"><span data-sym>${E(sym)}</span><input id="f-${path}" type="text" inputmode="decimal" autocomplete="off" data-bind="${path}" data-money value="${E(v)}" placeholder="${E(opts.ph || '0')}" ${opts.attr || ''}></div>
      <div class="hint" data-money-hint="${path}"></div>
      <div class="field-error" data-err="${path}"></div>
    </div>`;
  }
  function toggle(path, label, desc) {
    const v = !!get(bill, path);
    return `<label class="switch-row">
      <span class="switch"><input type="checkbox" data-bind="${path}" ${v ? 'checked' : ''}><span class="slider"></span></span>
      <span><strong>${label}</strong>${desc ? `<span class="muted small d-block">${desc}</span>` : ''}</span>
    </label>`;
  }
  function select(path, label, options, opts = {}) {
    const v = get(bill, path);
    return `<div class="field ${opts.span ? 'span-' + opts.span : ''}">
      <label for="f-${path}">${label}</label>
      <select id="f-${path}" data-bind="${path}">${options.map(([k, t]) => `<option value="${E(k)}" ${k === v ? 'selected' : ''}>${E(t)}</option>`).join('')}</select>
    </div>`;
  }
  function imageField(path, label, help) {
    const src = Store.img(get(bill, path));
    return `<div class="field">
      <label>${label}</label>
      <div class="upload ${src ? 'has' : ''}" data-upload="${path}">
        <div class="upload-thumb">${src ? `<img src="${src}" alt="">` : '<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>'}</div>
        <div class="upload-body">
          <label class="btn btn-outline sm">Pilih Gambar<input type="file" accept="image/*" data-img="${path}" hidden></label>
          ${src ? `<button type="button" class="btn btn-ghost sm" data-img-clear="${path}">Hapus</button>` : ''}
          <div class="hint">${help || 'PNG / JPG'}</div>
        </div>
      </div>
    </div>`;
  }
  function section(id, title, body, open = true, extra = '') {
    return `<section class="card form-section ${open ? 'open' : ''}" data-section="${id}">
      <button type="button" class="section-head" data-toggle-section>
        <span>${title}</span>${extra}
        <svg class="chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="section-body">${body}</div>
    </section>`;
  }

  /* ---------- sections ---------- */
  function secDetail() {
    const statusOpts = Object.entries(U.STATUS).map(([k, v]) => [k, v.label]);
    const curOpts = Object.keys(U.CURRENCIES).map(k => [k, `${k} (${U.CURRENCIES[k].symbol})`]);
    return section('detail', 'Jenis & Detail Bill', `
      <div class="seg" data-type-switch>
        <button type="button" data-type="PAY" class="${bill.type === 'PAY' ? 'active' : ''}">Bill Pembayaran</button>
        <button type="button" data-type="INV" class="${bill.type === 'INV' ? 'active' : ''}">Bill Tagihan / Invoice</button>
      </div>
      <div class="form-grid">
        ${input('title', 'Judul Bill', { ph: 'INVOICE' })}
        <div class="field">
          <label for="f-number">Nomor Bill <span class="req">*</span></label>
          <div class="input-group">
            <input id="f-number" type="text" data-bind="number" value="${E(bill.number)}">
            <button type="button" class="btn btn-outline sm" data-regen title="Buat nomor otomatis">Auto</button>
          </div>
          <div class="field-error" data-err="number"></div>
        </div>
        ${input('ref', 'Reference Number', { ph: 'Opsional' })}
        ${input('po', 'Purchase Order Number', { ph: 'Opsional' })}
        ${input('createdDate', 'Tanggal Dibuat', { type: 'date' })}
        ${input('createdTime', 'Jam Dibuat', { type: 'time', help: `Zona waktu: ${E(Store.state.settings.tz)}` })}
        ${input('billDate', 'Tanggal Tagihan', { type: 'date' })}
        <div class="field">
          <label for="f-dueDate">Tanggal Jatuh Tempo</label>
          <input id="f-dueDate" type="date" data-bind="dueDate" value="${E(bill.dueDate)}">
          <div class="chips"><button type="button" data-due="7">+7 hari</button><button type="button" data-due="14">+14</button><button type="button" data-due="30">+30</button><button type="button" data-due="0">Kosongkan</button></div>
        </div>
        ${select('currency', 'Mata Uang', curOpts)}
        ${select('status', 'Status', statusOpts)}
        ${input('payDate', 'Tanggal Pembayaran', { type: 'date', help: 'Terisi otomatis saat status LUNAS' })}
        ${input('payTime', 'Jam Pembayaran', { type: 'time' })}
      </div>`);
  }

  function secBusiness() {
    const b = 'business.';
    return section('business', 'Data Usaha', `
      <div class="form-grid">
        ${imageField(b + 'logo', 'Upload Logo', 'PNG transparan disarankan')}
        ${input(b + 'name', 'Nama Usaha', { ph: 'PT / Toko / Studio' })}
        ${input(b + 'tagline', 'Tagline')}
        ${input(b + 'owner', 'Nama Pemilik')}
        ${textarea(b + 'address', 'Alamat', { rows: 2, span: 2 })}
        ${input(b + 'city', 'Kota')}
        ${input(b + 'province', 'Provinsi')}
        ${input(b + 'zip', 'Kode Pos')}
        ${input(b + 'country', 'Negara')}
        ${input(b + 'wa', 'WhatsApp', { type: 'tel', ph: '08xxxxxxxxxx' })}
        ${input(b + 'phone', 'Telepon', { type: 'tel' })}
        ${input(b + 'email', 'Email', { type: 'email' })}
        ${input(b + 'website', 'Website')}
        ${input(b + 'instagram', 'Instagram', { ph: '@username' })}
      </div>
      <label class="check"><input type="checkbox" data-biz-default ${saveBizDefault ? 'checked' : ''}> Simpan sebagai data default</label>
      <p class="hint">Jika dicentang, data usaha ini otomatis muncul saat membuat bill baru.</p>`, isNew && !bill.business.name);
  }

  function secCustomer() {
    const c = 'customer.';
    const opts = Store.state.customers.map(x => `<option value="${x.id}" ${x.id === bill.customerId ? 'selected' : ''}>${E(x.name)}${x.company ? ' — ' + E(x.company) : ''}${x.wa ? ' · ' + E(x.wa) : ''}</option>`).join('');
    return section('customer', 'Data Customer', `
      <div class="field">
        <label for="f-pick-customer">Pilih Customer Tersimpan</label>
        <div class="input-group">
          <select id="f-pick-customer" data-pick-customer><option value="">— Customer baru —</option>${opts}</select>
          <button type="button" class="btn btn-outline sm" data-clear-customer>Baru</button>
        </div>
      </div>
      <div class="form-grid">
        ${input(c + 'name', 'Nama Customer', { req: true })}
        ${input(c + 'company', 'Nama Perusahaan')}
        ${input(c + 'wa', 'WhatsApp', { type: 'tel' })}
        ${input(c + 'phone', 'Telepon', { type: 'tel' })}
        ${input(c + 'email', 'Email', { type: 'email', span: 2 })}
        ${textarea(c + 'address', 'Alamat', { rows: 2, span: 2 })}
        ${input(c + 'city', 'Kota')}
        ${input(c + 'province', 'Provinsi')}
        ${input(c + 'country', 'Negara')}
        ${textarea(c + 'note', 'Catatan Customer (data customer)', { rows: 2, span: 2 })}
      </div>
      <div class="row-end"><button type="button" class="btn btn-outline" data-save-customer>Simpan Customer</button></div>`);
  }

  function itemRowAuto(it, i) {
    const sym = E(U.CURRENCIES[bill.currency].symbol);
    return `<div class="item-row" data-idx="${i}">
      <div class="item-no">${i + 1}</div>
      <div class="item-fields">
        <div class="field f-name"><label>Nama Item</label><input type="text" data-item="name" value="${E(it.name)}" placeholder="Nama produk / jasa"><div class="field-error" data-err="items.${i}.name"></div></div>
        <div class="field f-desc"><label>Deskripsi</label><input type="text" data-item="desc" value="${E(it.desc)}" placeholder="Opsional"></div>
        <div class="field f-qty"><label>Qty</label><input type="text" inputmode="decimal" data-item="qty" value="${E(it.qty)}"><div class="field-error" data-err="items.${i}.qty"></div></div>
        <div class="field f-unit"><label>Unit</label><input type="text" data-item="unit" value="${E(it.unit)}" placeholder="pcs"></div>
        <div class="field f-price"><label>Harga Satuan</label><div class="money-input"><span>${sym}</span><input type="text" inputmode="decimal" autocomplete="off" data-item="price" data-money-item value="${E(it.price)}" placeholder="0"></div><div class="hint" data-item-hint="price"></div><div class="field-error" data-err="items.${i}.price"></div></div>
        <div class="field f-disc"><label>Diskon Item</label><div class="money-input"><span>${sym}</span><input type="text" inputmode="decimal" autocomplete="off" data-item="discount" data-money-item value="${E(it.discount)}" placeholder="0"></div><div class="hint" data-item-hint="discount"></div><div class="field-error" data-err="items.${i}.discount"></div></div>
        <div class="field f-total"><label>Total</label><div class="line-total" data-line-total>-</div></div>
      </div>
      <div class="item-tools">
        <button type="button" class="icon-btn sm" data-item-up title="Naik"><svg viewBox="0 0 24 24"><path d="m18 15-6-6-6 6"/></svg></button>
        <button type="button" class="icon-btn sm" data-item-down title="Turun"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
        <button type="button" class="icon-btn sm danger" data-item-del title="Hapus item"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
      </div>
    </div>`;
  }
  function itemRowManual(it, i) {
    const sym = E(U.CURRENCIES[bill.currency].symbol);
    return `<div class="item-row manual" data-idx="${i}">
      <div class="item-no">${i + 1}</div>
      <div class="item-fields">
        <div class="field f-mdesc"><label>Deskripsi</label><input type="text" data-mitem="desc" value="${E(it.desc)}" placeholder="Contoh: Jasa pembuatan website"><div class="field-error" data-err="manualItems.${i}.desc"></div></div>
        <div class="field f-mamount"><label>Nominal</label><div class="money-input"><span>${sym}</span><input type="text" inputmode="decimal" autocomplete="off" data-mitem="amount" data-money-item value="${E(it.amount)}" placeholder="2500000"></div><div class="hint" data-item-hint="amount"></div><div class="field-error" data-err="manualItems.${i}.amount"></div></div>
      </div>
      <div class="item-tools">
        <button type="button" class="icon-btn sm" data-item-up title="Naik"><svg viewBox="0 0 24 24"><path d="m18 15-6-6-6 6"/></svg></button>
        <button type="button" class="icon-btn sm" data-item-down title="Turun"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
        <button type="button" class="icon-btn sm danger" data-item-del title="Hapus item"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
      </div>
    </div>`;
  }
  function itemsHTML() {
    return bill.inputMode === 'manual'
      ? bill.manualItems.map(itemRowManual).join('')
      : bill.items.map(itemRowAuto).join('');
  }
  function secItems() {
    return section('items', 'Item & Nominal', `
      <div class="mode-bar">
        <div class="seg sm" data-mode-switch>
          <button type="button" data-mode="auto" class="${bill.inputMode === 'auto' ? 'active' : ''}">Mode Otomatis</button>
          <button type="button" data-mode="manual" class="${bill.inputMode === 'manual' ? 'active' : ''}">Mode Nominal Manual</button>
        </div>
        <label class="switch-row compact">
          <span class="switch"><input type="checkbox" data-manual-toggle ${bill.inputMode === 'manual' ? 'checked' : ''}><span class="slider"></span></span>
          <span>Input nominal manual</span>
        </label>
      </div>
      <p class="hint mb" data-mode-hint>${bill.inputMode === 'manual'
        ? 'Ketik nominal bebas tanpa format, contoh <code>2500000</code>. Tampilan di bill otomatis menjadi format mata uang.'
        : 'Total per item dihitung otomatis: Qty × Harga Satuan − Diskon Item.'}</p>
      <div class="items" data-items>${itemsHTML()}</div>
      <div class="field-error" data-err="items"></div>
      <button type="button" class="btn btn-outline add-item" data-item-add><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Tambah Item</button>`);
  }

  function secSummary() {
    const manual = bill.inputMode === 'manual';
    return section('summary', 'Ringkasan Nominal', `
      <div class="form-grid" data-summary-fields>
        ${manual ? money('amounts.subtotal', 'Subtotal', { ph: 'Otomatis' }) : ''}
        ${money('amounts.discount', 'Diskon')}
        <div class="field">
          <label for="f-amounts.taxRate">Pajak (%)</label>
          <div class="money-input"><input id="f-amounts.taxRate" type="text" inputmode="decimal" data-bind="amounts.taxRate" value="${E(bill.amounts.taxRate)}" placeholder="0"><span class="suffix">%</span></div>
          <div class="field-error" data-err="amounts.taxRate"></div>
        </div>
        ${manual ? money('amounts.tax', 'Pajak (nominal)', { ph: 'Otomatis dari %' }) : ''}
        ${money('amounts.service', 'Service Fee')}
        ${money('amounts.admin', 'Admin Fee')}
        ${money('amounts.extra', 'Biaya Tambahan')}
        ${money('amounts.shipping', 'Ongkir')}
        ${money('amounts.dp', 'Uang Muka / DP')}
        ${money('amounts.paid', 'Sudah Dibayar')}
        ${manual ? money('amounts.sisa', 'Sisa Tagihan', { ph: 'Otomatis' }) : ''}
      </div>
      <div class="calc-box" data-calc></div>
      ${toggle('overrideGrand', 'Override Grand Total', 'Ketik Grand Total sendiri, misalnya untuk pembulatan.')}
      <div data-grand-wrap class="${bill.overrideGrand ? '' : 'hidden'}">
        ${money('grandManual', 'Grand Total (manual)', { ph: 'Contoh: 2500000' })}
      </div>`);
  }

  function paymentLogHTML() {
    if (!bill.payments.length) return '<p class="muted small">Belum ada pembayaran tercatat.</p>';
    return `<ol class="pay-list">${bill.payments.map((p, i) => `
      <li><div><strong>Pembayaran ${i + 1}</strong><span class="muted small">${U.fmtDate(p.date)} · ${E(p.time || '-')} · ${E(U.METHODS[p.method] || p.method)}</span>${p.note ? `<span class="muted small">${E(p.note)}</span>` : ''}</div>
      <div class="pay-right"><strong>${U.money(p.amount, bill.currency)}</strong><button type="button" class="icon-btn sm danger" data-pay-del="${p.id}" title="Hapus pembayaran"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div></li>`).join('')}</ol>`;
  }

  function secPayment() {
    const m = bill.paymentMethod;
    const methods = Object.entries(U.METHODS);
    const ew = ['DANA', 'OVO', 'GOPAY', 'SHOPEEPAY', 'LINKAJA', 'LAINNYA'];
    return section('payment', 'Metode & Pembayaran', `
      <div class="method-grid" data-method-switch>
        ${methods.map(([k, v]) => `<button type="button" data-method="${k}" class="${k === m ? 'active' : ''}">${v}</button>`).join('')}
      </div>
      <div class="method-panel ${m === 'TRANSFER' ? '' : 'hidden'}" data-panel="TRANSFER">
        <div class="form-grid">
          ${input('bank.name', 'Nama Bank', { ph: 'BCA / Mandiri / BRI' })}
          <div class="field">
            <label for="f-bank.number">Nomor Rekening</label>
            <div class="input-group"><input id="f-bank.number" type="text" inputmode="numeric" data-bind="bank.number" value="${E(bill.bank.number)}"><button type="button" class="btn btn-outline sm" data-copy-rek>Copy</button></div>
          </div>
          ${input('bank.holder', 'Nama Pemilik')}
          ${input('bank.branch', 'Cabang')}
        </div>
      </div>
      <div class="method-panel ${m === 'EWALLET' ? '' : 'hidden'}" data-panel="EWALLET">
        <div class="form-grid">
          ${select('ewallet.provider', 'E-Wallet', ew.map(x => [x, x === 'LAINNYA' ? 'Lainnya' : x]))}
          ${input('ewallet.providerOther', 'Nama E-Wallet (jika lainnya)')}
          ${input('ewallet.number', 'Nomor E-Wallet', { type: 'tel' })}
          ${input('ewallet.holder', 'Nama Pemilik')}
        </div>
      </div>
      <div class="qris-box">
        <div class="form-grid">
          ${imageField('qris', 'Upload QRIS', 'Gunakan gambar QRIS asli agar tetap terbaca')}
          <div class="field">${toggle('showQris', 'Tampilkan QRIS di bill', 'QRIS ikut muncul pada file download & print.')}</div>
        </div>
      </div>
      <div class="sub-card">
        <div class="sub-card-head"><strong>Payment History</strong><button type="button" class="btn btn-outline sm" data-add-payment>+ Add Payment</button></div>
        <div data-pay-log>${paymentLogHTML()}</div>
        ${toggle('showPaymentLog', 'Tampilkan riwayat pembayaran di bill')}
      </div>`);
  }

  function secNotes() {
    const note = bill.autoNote.edited ? bill.autoNote : Calc.autoNoteFor(bill);
    return section('notes', 'Catatan', `
      <div class="auto-note">
        <div class="auto-note-head"><strong>Catatan Otomatis</strong><button type="button" class="btn btn-ghost sm" data-reset-note>Reset ke otomatis</button></div>
        <div class="form-grid">
          <div class="field span-2"><label>Judul</label><input type="text" data-note="title" value="${E(note.title)}"></div>
          <div class="field span-2"><label>Isi</label><textarea rows="3" data-note="text">${E(note.text)}</textarea></div>
        </div>
      </div>
      <div class="form-grid">
        ${textarea('notes.customer', 'Catatan untuk Customer', { span: 2, rows: 2 })}
        ${textarea('notes.instructions', 'Instruksi Pembayaran', { span: 2, rows: 2 })}
        ${textarea('notes.terms', 'Terms & Conditions', { span: 2, rows: 3 })}
        ${textarea('notes.footer', 'Footer Message', { span: 2, rows: 2 })}
        ${textarea('notes.internal', 'Catatan Internal', { span: 2, rows: 2, help: '🔒 Tidak tampil di hasil bill.' })}
      </div>`, false);
  }

  function secLook() {
    return section('look', 'Template & Warna', `
      <div class="tpl-pick" data-tpl-pick>
        ${Object.entries(BillView.TEMPLATES).map(([k, t]) => `<button type="button" data-tpl="${k}" class="${bill.template === k ? 'active' : ''}"><span class="tpl-sw tpl-sw-${k}"></span>${t.name}</button>`).join('')}
      </div>
      <div class="form-grid three">
        <div class="field"><label>Primary Color</label><div class="color-input"><input type="color" data-bind="colors.primary" value="${E(bill.colors.primary)}"><code data-color-code="colors.primary">${E(bill.colors.primary)}</code></div></div>
        <div class="field"><label>Secondary Color</label><div class="color-input"><input type="color" data-bind="colors.secondary" value="${E(bill.colors.secondary)}"><code data-color-code="colors.secondary">${E(bill.colors.secondary)}</code></div></div>
        <div class="field"><label>Accent Color</label><div class="color-input"><input type="color" data-bind="colors.accent" value="${E(bill.colors.accent)}"><code data-color-code="colors.accent">${E(bill.colors.accent)}</code></div></div>
      </div>
      <p class="hint">Data tidak hilang saat template diganti.</p>`, false);
  }

  /* ---------- render ---------- */
  function render(view, params) {
    root = view;
    dirty = false;
    saveBizDefault = false;
    if (params.id && Store.getBill(params.id)) {
      bill = Calc.normalize(U.clone(Store.getBill(params.id)));
      isNew = false;
    } else {
      bill = Calc.newBill(params.type === 'PAY' ? 'PAY' : 'INV');
      if (bill.lockPaid) Calc.markPaid(bill);
      isNew = true;
      let pre = null;
      try { pre = sessionStorage.getItem('bpm_prefill_customer'); sessionStorage.removeItem('bpm_prefill_customer'); } catch (e) {}
      const pc = pre && Store.getCustomer(pre);
      if (pc) {
        bill.customerId = pc.id;
        Object.keys(bill.customer).forEach(k => { bill.customer[k] = pc[k] || ''; });
      }
      if (!params.type) {
        // dibuka dari menu tanpa memilih jenis
        setTimeout(() => UI.chooseType(), 50);
      }
    }
    Pages.create.title = isNew ? 'Buat Bill' : 'Edit Bill';
    document.getElementById('page-title').textContent = isNew ? 'Buat Bill' : 'Edit Bill';
    document.getElementById('page-sub').textContent = isNew ? UI.typeLabel(bill.type) : bill.number;

    view.innerHTML = `
      <div class="editor">
        <form class="editor-form" novalidate autocomplete="off" data-form>
          <div class="action-bar card">
            <div class="action-bar-title">
              <span class="type-pill ${bill.type === 'PAY' ? 'pay' : 'inv'}" data-type-pill>${UI.typeLabel(bill.type)}</span>
              <strong class="mono" data-number-label>${E(bill.number)}</strong>
              <span data-dirty class="dirty hidden">• belum disimpan</span>
            </div>
            <div class="action-bar-btns">
              <button type="button" class="btn btn-primary" data-act="save">Save Bill</button>
              <button type="button" class="btn btn-dark" data-act="save-dl">Save & Download</button>
              <button type="button" class="btn btn-outline" data-act="preview">Preview</button>
              <button type="button" class="btn btn-outline" data-act="print">Print</button>
              <button type="button" class="btn btn-outline" data-act="duplicate">Duplicate</button>
              <button type="button" class="btn btn-ghost" data-act="reset">Reset</button>
            </div>
          </div>
          ${secDetail()}
          ${secCustomer()}
          ${secItems()}
          ${secSummary()}
          ${secPayment()}
          ${secBusiness()}
          ${secNotes()}
          ${secLook()}
        </form>
        <aside class="editor-preview">
          <div class="preview-head">
            <strong>Live Preview</strong>
            <div class="preview-tools">
              <button type="button" class="btn btn-ghost sm" data-act="dl-png">PNG</button>
              <button type="button" class="btn btn-ghost sm" data-act="dl-jpg">JPG</button>
              <button type="button" class="btn btn-ghost sm" data-act="dl-pdf">PDF</button>
            </div>
          </div>
          <div class="preview-frame"><div class="preview-scaler" data-scaler></div></div>
        </aside>
      </div>
      <div class="sticky-save only-mobile">
        <button type="button" class="btn btn-primary block" data-act="save">Save Bill</button>
        <button type="button" class="btn btn-dark" data-act="save-dl" aria-label="Save & Download"><svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg></button>
      </div>`;

    view.addEventListener('input', onInput);
    view.addEventListener('change', onChange);
    view.addEventListener('click', onClick);
    renderPreview(true);
    updateComputed();
  }

  /* ---------- preview ---------- */
  function renderPreview(immediate) {
    clearTimeout(previewTimer);
    const run = () => {
      const scaler = root.querySelector('[data-scaler]');
      if (!scaler) return;
      scaler.innerHTML = BillView.render(effectiveBill(), { id: 'bill-preview' });
      if (!fitFn) fitFn = BillActions.fitPreview(scaler);
      else fitFn();
      const bp = scaler.querySelector('#bill-preview');
      bp.querySelectorAll('img').forEach(i => i.addEventListener('load', () => fitFn && fitFn()));
    };
    if (immediate) run(); else previewTimer = setTimeout(run, 60);
  }
  /** bill + status turunan untuk preview */
  function effectiveBill() {
    const b = { ...bill };
    b.status = Calc.deriveStatus(b);
    return b;
  }

  /* ---------- update angka & hint tanpa render ulang form ---------- */
  function updateComputed() {
    const c = Calc.compute(bill);
    const cur = bill.currency;
    // hint nominal field
    U.$$('[data-money-hint]', root).forEach(h => {
      const raw = get(bill, h.dataset.moneyHint);
      const v = U.parseMoney(raw, cur);
      h.textContent = v === null ? '' : isNaN(v) ? '' : '= ' + U.money(v, cur);
      const err = root.querySelector(`[data-err="${h.dataset.moneyHint}"]`);
      if (err && !err.dataset.fromSave) err.textContent = v !== null && isNaN(v) ? 'Nominal tidak valid' : '';
    });
    // baris item
    U.$$('.item-row', root).forEach(row => {
      const i = +row.dataset.idx;
      const line = c.lines[i];
      const t = row.querySelector('[data-line-total]');
      if (t && line) t.textContent = U.money(line.total, cur);
      row.querySelectorAll('[data-item-hint]').forEach(h => {
        const src = bill.inputMode === 'manual' ? bill.manualItems[i] : bill.items[i];
        const raw = src ? src[h.dataset.itemHint] : '';
        const v = U.parseMoney(raw, cur);
        h.textContent = v === null || isNaN(v) ? '' : '= ' + U.money(v, cur);
        const key = `${bill.inputMode === 'manual' ? 'manualItems' : 'items'}.${i}.${h.dataset.itemHint}`;
        const err = row.querySelector(`[data-err="${key}"]`);
        if (err) err.textContent = v !== null && isNaN(v) ? 'Nominal tidak valid' : (err.dataset.fromSave ? err.textContent : '');
      });
    });
    // paid terkunci saat LUNAS
    const paidInput = root.querySelector('[data-bind="amounts.paid"]');
    if (paidInput && bill.lockPaid && bill.status === 'LUNAS' && document.activeElement !== paidInput) {
      paidInput.value = U.rawNum(c.paid);
      bill.amounts.paid = paidInput.value;
    }
    // placeholder field otomatis (mode manual)
    const ph = { 'amounts.subtotal': c.itemsSum, 'amounts.tax': Math.round(Math.max(c.subtotal - c.discount, 0) * c.taxRate) / 100, 'amounts.sisa': Math.max(c.grand - c.totalPaid, 0) };
    Object.entries(ph).forEach(([p, v]) => {
      const el = root.querySelector(`[data-bind="${p}"]`);
      if (el) el.placeholder = 'Otomatis: ' + U.rawNum(v);
    });
    // kotak kalkulasi
    const box = root.querySelector('[data-calc]');
    if (box) {
      const st = Calc.deriveStatus(bill, c);
      box.innerHTML = `
        <div class="calc-row"><span>Subtotal</span><span>${U.money(c.subtotal, cur)}</span></div>
        ${c.discount ? `<div class="calc-row"><span>Diskon</span><span>-${U.money(c.discount, cur)}</span></div>` : ''}
        ${c.tax ? `<div class="calc-row"><span>Pajak</span><span>${U.money(c.tax, cur)}</span></div>` : ''}
        ${(c.service + c.admin + c.extra + c.shipping) ? `<div class="calc-row"><span>Biaya lain</span><span>${U.money(c.service + c.admin + c.extra + c.shipping, cur)}</span></div>` : ''}
        <div class="calc-row muted"><span>Hasil kalkulasi</span><span>${U.money(c.calcGrand, cur)}</span></div>
        <div class="calc-row grand"><span>Grand Total${bill.overrideGrand && c.grand !== c.calcGrand ? ' (override)' : ''}</span><span>${U.money(c.grand, cur)}</span></div>
        <div class="calc-row"><span>Sudah Dibayar (DP + bayar)</span><span>${U.money(c.totalPaid, cur)}</span></div>
        <div class="calc-row ${c.sisa > 0 ? 'text-danger' : 'text-success'}"><span>Sisa Tagihan</span><strong>${U.money(c.sisa, cur)}</strong></div>
        <div class="calc-row"><span>Status otomatis</span><span>${UI.badge(st)}</span></div>`;
      // sinkron select status dengan status turunan
      const sel = root.querySelector('[data-bind="status"]');
      if (sel && sel.value !== st && document.activeElement !== sel) sel.value = st;
    }
    const lbl = root.querySelector('[data-number-label]');
    if (lbl) lbl.textContent = bill.number;
  }

  function markDirty() {
    dirty = true;
    const d = root.querySelector('[data-dirty]');
    if (d) d.classList.remove('hidden');
  }

  /* ---------- events ---------- */
  function onInput(e) {
    const t = e.target;
    if (t.tagName === 'SELECT') return; // select ditangani oleh event change
    if (t.dataset.bind) {
      if (t.type === 'checkbox') return; // ditangani change
      set(bill, t.dataset.bind, t.value);
      if (t.dataset.bind === 'amounts.paid' || t.dataset.bind === 'amounts.dp') bill.lockPaid = false;
      if (t.dataset.bind === 'amounts.paid' && bill.status === 'LUNAS') bill.status = 'SEBAGIAN';
      if (t.dataset.bind === 'dueDate' || t.dataset.bind === 'amounts.paid') bill.status = Calc.deriveStatus(bill);
      if (t.type === 'color') { const code = root.querySelector(`[data-color-code="${t.dataset.bind}"]`); if (code) code.textContent = t.value; }
      clearErr(t.dataset.bind);
    } else if (t.dataset.item) {
      const i = +t.closest('.item-row').dataset.idx;
      bill.items[i][t.dataset.item] = t.value;
      clearErr(`items.${i}.${t.dataset.item}`); clearErr('items');
    } else if (t.dataset.mitem) {
      const i = +t.closest('.item-row').dataset.idx;
      bill.manualItems[i][t.dataset.mitem] = t.value;
      clearErr(`manualItems.${i}.${t.dataset.mitem}`); clearErr('items');
    } else if (t.dataset.note) {
      if (!bill.autoNote.edited) {
        const base = Calc.autoNoteFor(bill);
        bill.autoNote = { title: base.title, text: base.text, edited: true };
      }
      bill.autoNote[t.dataset.note] = t.value;
    } else {
      return;
    }
    markDirty();
    updateComputed();
    renderPreview();
  }

  function onChange(e) {
    const t = e.target;
    if (t.dataset.bind && t.type === 'checkbox') {
      set(bill, t.dataset.bind, t.checked);
      if (t.dataset.bind === 'overrideGrand') {
        root.querySelector('[data-grand-wrap]').classList.toggle('hidden', !t.checked);
        if (t.checked && !bill.grandManual) {
          bill.grandManual = U.rawNum(Calc.compute({ ...bill, overrideGrand: false }).calcGrand);
          const gi = root.querySelector('[data-bind="grandManual"]');
          if (gi) { gi.value = bill.grandManual; gi.focus(); gi.select(); }
        }
      }
    } else if (t.dataset.bind === 'status') {
      onStatusChange(t.value);
    } else if (t.dataset.bind === 'currency') {
      bill.currency = t.value;
      U.$$('.money-input > span:first-child', root).forEach(s => { if (!s.classList.contains('suffix')) s.textContent = U.CURRENCIES[bill.currency].symbol; });
    } else if (t.dataset.bind && t.tagName === 'SELECT') {
      set(bill, t.dataset.bind, t.value);
    } else if (t.dataset.img) {
      return handleImage(t);
    } else if (t.dataset.pickCustomer !== undefined) {
      return pickCustomer(t.value);
    } else if (t.dataset.bizDefault !== undefined) {
      saveBizDefault = t.checked;
      return;
    } else if (t.dataset.manualToggle !== undefined) {
      return setMode(t.checked ? 'manual' : 'auto');
    } else if (t.dataset.bind === 'dueDate' || t.dataset.bind === 'createdDate') {
      set(bill, t.dataset.bind, t.value);
      bill.status = Calc.deriveStatus(bill);
    } else {
      return;
    }
    markDirty();
    updateComputed();
    renderPreview();
    if (!bill.autoNote.edited) refreshNoteFields();
  }

  function onStatusChange(st) {
    const prev = bill.status;
    if (st === 'LUNAS') {
      Calc.markPaid(bill);
    } else {
      bill.status = st;
      bill.lockPaid = false;
      if (['MENUNGGU', 'BELUM_LUNAS'].includes(st) && prev === 'LUNAS') {
        bill.amounts.paid = ''; // kembali belum dibayar
        const pi = root.querySelector('[data-bind="amounts.paid"]'); if (pi) pi.value = '';
      }
      if (!['DRAFT', 'DIBATALKAN', 'REFUND'].includes(st)) {
        const d = Calc.deriveStatus(bill);
        if (d !== st) {
          bill.status = d;
          UI.toast(`Status disesuaikan otomatis menjadi "${U.STATUS[d].label}" berdasarkan nominal pembayaran.`, 'info');
        }
      }
    }
    // tanggal & jam pembayaran otomatis
    ['payDate', 'payTime'].forEach(k => { const el = root.querySelector(`[data-bind="${k}"]`); if (el) el.value = bill[k] || ''; });
  }

  function refreshNoteFields() {
    const n = Calc.autoNoteFor(effectiveBill());
    const ti = root.querySelector('[data-note="title"]'); const tx = root.querySelector('[data-note="text"]');
    if (ti) ti.value = n.title; if (tx) tx.value = n.text;
  }

  async function handleImage(inputEl) {
    const path = inputEl.dataset.img;
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    try {
      const isQris = path === 'qris';
      const data = await U.readImage(file, isQris ? 1200 : 800, true);
      set(bill, path, Store.putImage(data));
      if (path === 'qris') bill.showQris = true;
      refreshUpload(path);
      markDirty();
      renderPreview(true);
      UI.toast('Gambar berhasil diupload');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }
  function refreshUpload(path) {
    const box = root.querySelector(`[data-upload="${path}"]`);
    if (!box) return;
    const labelMap = { 'business.logo': 'Upload Logo', qris: 'Upload QRIS', 'signature.sign': 'Upload Tanda Tangan', 'signature.stamp': 'Upload Stempel' };
    const tmp = document.createElement('div');
    tmp.innerHTML = imageField(path, labelMap[path] || 'Gambar', box.querySelector('.hint').textContent);
    box.closest('.field').replaceWith(tmp.firstElementChild);
    // sinkron toggle
    ['showQris'].forEach(p => {
      const cb = root.querySelector(`[data-bind="${p}"]`); if (cb) cb.checked = !!get(bill, p);
    });
  }

  function pickCustomer(id) {
    const c = Store.getCustomer(id);
    if (!c) return clearCustomer();
    bill.customerId = c.id;
    bill.customer = { name: c.name || '', company: c.company || '', wa: c.wa || '', phone: c.phone || '', email: c.email || '', address: c.address || '', city: c.city || '', province: c.province || '', country: c.country || '', note: c.note || '' };
    fillCustomerFields();
    markDirty(); updateComputed(); renderPreview();
    UI.toast(`Customer ${c.name} dipilih`, 'info', 1800);
  }
  function clearCustomer() {
    bill.customerId = '';
    Object.keys(bill.customer).forEach(k => { bill.customer[k] = ''; });
    fillCustomerFields();
    const sel = root.querySelector('[data-pick-customer]'); if (sel) sel.value = '';
    markDirty(); renderPreview();
  }
  function fillCustomerFields() {
    Object.keys(bill.customer).forEach(k => {
      const el = root.querySelector(`[data-bind="customer.${k}"]`);
      if (el) el.value = bill.customer[k] || '';
    });
    clearErr('customer.name');
  }
  function saveCustomerOnly(silent) {
    const c = bill.customer;
    if (!c.name.trim()) {
      if (!silent) { showErr('customer.name', 'Nama customer wajib diisi'); UI.toast('Nama customer wajib diisi', 'error'); }
      return null;
    }
    const existing = bill.customerId ? Store.getCustomer(bill.customerId) : Store.findSameCustomer(c);
    const rec = { ...(existing || {}), ...c, name: c.name.trim() };
    if (existing) rec.id = existing.id;
    const saved = Store.saveCustomer(rec);
    bill.customerId = saved.id;
    // perbarui dropdown
    const sel = root.querySelector('[data-pick-customer]');
    if (sel) {
      sel.innerHTML = '<option value="">— Customer baru —</option>' + Store.state.customers.map(x => `<option value="${x.id}">${E(x.name)}${x.company ? ' — ' + E(x.company) : ''}${x.wa ? ' · ' + E(x.wa) : ''}</option>`).join('');
      sel.value = saved.id;
    }
    if (!silent) UI.toast(existing ? 'Data customer diperbarui' : 'Customer baru disimpan');
    return saved;
  }

  function setMode(mode) {
    if (bill.inputMode === mode) return;
    bill.inputMode = mode;
    if (mode === 'manual' && (!bill.manualItems.length || (bill.manualItems.length === 1 && !bill.manualItems[0].desc && !bill.manualItems[0].amount))) {
      // bawa item dari mode otomatis agar data tidak hilang
      const c = Calc.compute({ ...bill, inputMode: 'auto' });
      const filled = bill.items.filter(i => i.name || i.price);
      bill.manualItems = filled.length
        ? filled.map((it, i) => ({ desc: [it.name, it.desc].filter(Boolean).join(' — '), amount: U.rawNum(c.lines[bill.items.indexOf(it)].total) }))
        : [{ desc: '', amount: '' }];
    }
    if (mode === 'auto' && !bill.items.length) bill.items = [{ name: '', desc: '', qty: '1', unit: '', price: '', discount: '' }];
    // render ulang section item & ringkasan
    const secI = root.querySelector('[data-section="items"]');
    const secS = root.querySelector('[data-section="summary"]');
    const t1 = document.createElement('div'); t1.innerHTML = secItems(); secI.replaceWith(t1.firstElementChild);
    const t2 = document.createElement('div'); t2.innerHTML = secSummary(); secS.replaceWith(t2.firstElementChild);
    markDirty(); updateComputed(); renderPreview(true);
  }

  function rerenderItems() {
    root.querySelector('[data-items]').innerHTML = itemsHTML();
    updateComputed(); renderPreview(); markDirty();
  }

  function switchType(type) {
    if (bill.type === type) return;
    const old = bill.type;
    bill.type = type;
    const oldPattern = new RegExp(`^${old}-\\d{4}-\\d+$`);
    if (oldPattern.test(bill.number)) bill.number = Store.nextNumber(type, new Date().getFullYear());
    if (!bill.title || bill.title === (old === 'PAY' ? 'PAYMENT RECEIPT' : 'INVOICE')) bill.title = type === 'PAY' ? 'PAYMENT RECEIPT' : 'INVOICE';
    if (type === 'PAY') {
      Calc.markPaid(bill);
    } else {
      if (bill.status === 'LUNAS' && bill.lockPaid && !bill.payments.length) {
        bill.status = 'MENUNGGU'; bill.lockPaid = false; bill.amounts.paid = ''; bill.payDate = ''; bill.payTime = '';
      }
      if (!bill.dueDate) bill.dueDate = U.addDays(bill.createdDate || U.today(), Number(Store.state.settings.dueDays) || 0);
    }
    // render ulang form dengan data sekarang
    rebuildForm();
    document.getElementById('page-sub').textContent = isNew ? UI.typeLabel(bill.type) : bill.number;
  }

  /** render ulang seluruh form (menjaga data) */
  function rebuildForm() {
    const openState = {};
    U.$$('[data-section]', root).forEach(s => { openState[s.dataset.section] = s.classList.contains('open'); });
    const form = root.querySelector('[data-form]');
    const bar = form.querySelector('.action-bar');
    form.innerHTML = '';
    form.appendChild(bar);
    const tmp = document.createElement('div');
    tmp.innerHTML = secDetail() + secCustomer() + secItems() + secSummary() + secPayment() + secBusiness() + secNotes() + secLook();
    Array.from(tmp.children).forEach(ch => {
      if (openState[ch.dataset.section] !== undefined) ch.classList.toggle('open', openState[ch.dataset.section]);
      form.appendChild(ch);
    });
    const pill = root.querySelector('[data-type-pill]');
    pill.className = `type-pill ${bill.type === 'PAY' ? 'pay' : 'inv'}`;
    pill.textContent = UI.typeLabel(bill.type);
    markDirty(); updateComputed(); renderPreview(true);
  }

  function onClick(e) {
    const t = e.target;
    const btn = t.closest('button');
    if (!btn) return;
    const d = btn.dataset;

    if (d.toggleSection !== undefined) { btn.closest('.form-section').classList.toggle('open'); return; }
    if (d.type) { return switchType(d.type); }
    if (d.mode) { const cb = root.querySelector('[data-manual-toggle]'); if (cb) cb.checked = d.mode === 'manual'; return setMode(d.mode); }
    if (d.regen !== undefined) {
      bill.number = Store.nextNumber(bill.type, new Date().getFullYear());
      root.querySelector('[data-bind="number"]').value = bill.number;
      clearErr('number'); markDirty(); updateComputed(); renderPreview(); return;
    }
    if (d.due !== undefined) {
      const n = +d.due;
      bill.dueDate = n ? U.addDays(bill.billDate || bill.createdDate || U.today(), n) : '';
      root.querySelector('[data-bind="dueDate"]').value = bill.dueDate;
      bill.status = Calc.deriveStatus(bill);
      markDirty(); updateComputed(); renderPreview(); if (!bill.autoNote.edited) refreshNoteFields(); return;
    }
    if (d.itemAdd !== undefined) {
      if (bill.inputMode === 'manual') bill.manualItems.push({ desc: '', amount: '' });
      else bill.items.push({ name: '', desc: '', qty: '1', unit: '', price: '', discount: '' });
      rerenderItems();
      const rows = root.querySelectorAll('.item-row');
      const last = rows[rows.length - 1];
      if (last) last.querySelector('input').focus();
      return;
    }
    if (d.itemDel !== undefined || d.itemUp !== undefined || d.itemDown !== undefined) {
      const i = +btn.closest('.item-row').dataset.idx;
      const arr = bill.inputMode === 'manual' ? bill.manualItems : bill.items;
      if (d.itemDel !== undefined) {
        arr.splice(i, 1);
        if (!arr.length) arr.push(bill.inputMode === 'manual' ? { desc: '', amount: '' } : { name: '', desc: '', qty: '1', unit: '', price: '', discount: '' });
      } else {
        const j = d.itemUp !== undefined ? i - 1 : i + 1;
        if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return rerenderItems();
    }
    if (d.method) {
      bill.paymentMethod = d.method;
      U.$$('[data-method]', root).forEach(b => b.classList.toggle('active', b.dataset.method === d.method));
      U.$$('[data-panel]', root).forEach(p => p.classList.toggle('hidden', p.dataset.panel !== d.method));
      if (d.method === 'QRIS') bill.showQris = true;
      const cb = root.querySelector('[data-bind="showQris"]'); if (cb) cb.checked = bill.showQris;
      markDirty(); renderPreview(); return;
    }
    if (d.copyRek !== undefined) {
      if (!bill.bank.number) return UI.toast('Nomor rekening masih kosong', 'error');
      U.copyText(bill.bank.number).then(ok => UI.toast(ok ? `Nomor rekening ${bill.bank.number} disalin` : 'Gagal menyalin', ok ? 'success' : 'error'));
      return;
    }
    if (d.imgClear) {
      set(bill, d.imgClear, '');
      refreshUpload(d.imgClear);
      markDirty(); renderPreview(true); return;
    }
    if (d.clearCustomer !== undefined) return clearCustomer();
    if (d.saveCustomer !== undefined) return saveCustomerOnly(false);
    if (d.addPayment !== undefined) return addPaymentLocal();
    if (d.payDel) {
      const p = bill.payments.find(x => x.id === d.payDel);
      if (!p) return;
      UI.confirm({ title: 'Hapus pembayaran?', message: `Pembayaran ${U.money(p.amount, bill.currency)} akan dihapus dan "Sudah Dibayar" dikurangi.`, okText: 'Hapus', danger: true }).then(ok => {
        if (!ok) return;
        const c = Calc.compute({ ...bill, lockPaid: false });
        bill.payments = bill.payments.filter(x => x.id !== d.payDel);
        bill.amounts.paid = U.rawNum(Math.max(c.paid - (U.parseMoney(p.amount, bill.currency) || 0), 0));
        bill.lockPaid = false;
        if (bill.status === 'LUNAS') bill.status = 'MENUNGGU';
        bill.status = Calc.deriveStatus(bill);
        const pi = root.querySelector('[data-bind="amounts.paid"]'); if (pi) pi.value = bill.amounts.paid;
        root.querySelector('[data-pay-log]').innerHTML = paymentLogHTML();
        markDirty(); updateComputed(); renderPreview();
      });
      return;
    }
    if (d.resetNote !== undefined) {
      bill.autoNote = { title: '', text: '', edited: false };
      refreshNoteFields(); markDirty(); renderPreview(); return;
    }
    if (d.tpl) {
      bill.template = d.tpl;
      U.$$('[data-tpl]', root).forEach(b => b.classList.toggle('active', b.dataset.tpl === d.tpl));
      markDirty(); renderPreview(true); return;
    }
    if (d.act) return action(d.act, btn);
  }

  function addPaymentLocal() {
    const c = Calc.compute(bill);
    const methods = Object.entries(U.METHODS).map(([k, v]) => `<option value="${k}" ${k === bill.paymentMethod ? 'selected' : ''}>${v}</option>`).join('');
    const m = UI.modal({
      title: 'Add Payment', size: 'md',
      body: `
        <div class="pay-sum">
          <div><span class="muted small">Grand Total</span><strong>${U.money(c.grand, bill.currency)}</strong></div>
          <div><span class="muted small">Sudah Dibayar</span><strong>${U.money(c.totalPaid, bill.currency)}</strong></div>
          <div><span class="muted small">Sisa</span><strong class="text-danger">${U.money(c.sisa, bill.currency)}</strong></div>
        </div>
        <form class="form-grid" novalidate>
          <div class="field span-2"><label>Jumlah Pembayaran <span class="req">*</span></label>
            <div class="money-input"><span>${E(U.CURRENCIES[bill.currency].symbol)}</span><input type="text" inputmode="decimal" name="amount" value="${U.rawNum(c.sisa)}"></div>
            <div class="hint" data-hint></div><div class="field-error" data-e></div></div>
          <div class="field"><label>Tanggal</label><input type="date" name="date" value="${U.today()}"></div>
          <div class="field"><label>Jam</label><input type="time" name="time" value="${U.nowTime()}"></div>
          <div class="field span-2"><label>Metode</label><select name="method">${methods}</select></div>
          <div class="field span-2"><label>Catatan</label><textarea name="note" rows="2"></textarea></div>
        </form>`,
      footer: '<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-ok>Tambah Pembayaran</button>'
    });
    const f = m.el.querySelector('form');
    const hint = m.el.querySelector('[data-hint]');
    const upd = () => { const v = U.parseMoney(f.amount.value, bill.currency); hint.textContent = v === null || isNaN(v) ? '' : '= ' + U.money(v, bill.currency); };
    f.amount.addEventListener('input', upd); upd();
    const ok = () => {
      const v = U.parseMoney(f.amount.value, bill.currency);
      if (v === null || isNaN(v) || v <= 0) { m.el.querySelector('[data-e]').textContent = v === null ? 'Jumlah wajib diisi' : 'Nominal tidak valid'; return; }
      Calc.addPayment(bill, { amount: f.amount.value, date: f.date.value || U.today(), time: f.time.value || U.nowTime(), method: f.method.value, note: f.note.value });
      m.close();
      const pi = root.querySelector('[data-bind="amounts.paid"]'); if (pi) pi.value = bill.amounts.paid;
      ['payDate', 'payTime'].forEach(k => { const el = root.querySelector(`[data-bind="${k}"]`); if (el) el.value = bill[k] || ''; });
      root.querySelector('[data-pay-log]').innerHTML = paymentLogHTML();
      markDirty(); updateComputed(); renderPreview();
      UI.toast(`Pembayaran ditambahkan. Status: ${U.STATUS[bill.status].label}`);
    };
    f.addEventListener('submit', e => { e.preventDefault(); ok(); });
    m.el.querySelector('[data-ok]').addEventListener('click', ok);
  }

  /* ---------- validasi ---------- */
  function clearErr(path) {
    const el = root.querySelector(`[data-err="${path}"]`);
    if (el) { el.textContent = ''; delete el.dataset.fromSave; }
    const f = root.querySelector(`[data-bind="${path}"]`);
    if (f) f.classList.remove('invalid');
  }
  function showErr(path, msg) {
    const el = root.querySelector(`[data-err="${path}"]`);
    if (el) { el.textContent = msg; el.dataset.fromSave = '1'; }
    const sec = el && el.closest('.form-section'); if (sec) sec.classList.add('open');
    const inp = el && el.closest('.field') && el.closest('.field').querySelector('input,textarea,select');
    if (inp) inp.classList.add('invalid');
  }
  function validate() {
    U.$$('[data-err]', root).forEach(el => { el.textContent = ''; delete el.dataset.fromSave; });
    U.$$('.invalid', root).forEach(el => el.classList.remove('invalid'));
    const errs = [];
    const cur = bill.currency;
    const add = (p, m) => errs.push([p, m]);
    if (!bill.customer.name.trim()) add('customer.name', 'Nama customer wajib diisi');
    if (!bill.number.trim()) add('number', 'Nomor bill wajib diisi');
    else if (Store.numberExists(bill.number.trim(), bill.id)) add('number', 'Nomor bill sudah dipakai bill lain');

    const bad = raw => { const v = U.parseMoney(raw, cur); return v !== null && isNaN(v); };
    if (bill.inputMode === 'auto') {
      const filled = bill.items.filter(it => it.name.trim() || it.price !== '' || it.desc.trim());
      if (!filled.length) add('items', 'Minimal satu item wajib diisi');
      bill.items.forEach((it, i) => {
        const any = it.name.trim() || it.price !== '' || it.desc.trim();
        if (!any) return;
        if (!it.name.trim()) add(`items.${i}.name`, 'Nama item wajib diisi');
        const q = U.parseMoney(it.qty, 'USD');
        if (q === null || isNaN(q) || q <= 0) add(`items.${i}.qty`, 'Qty tidak valid');
        const p = U.parseMoney(it.price, cur);
        if (p === null) add(`items.${i}.price`, 'Harga wajib diisi');
        else if (isNaN(p) || p < 0) add(`items.${i}.price`, 'Nominal tidak valid');
        if (bad(it.discount)) add(`items.${i}.discount`, 'Nominal tidak valid');
      });
    } else {
      const filled = bill.manualItems.filter(it => it.desc.trim() || it.amount !== '');
      if (!filled.length) add('items', 'Minimal satu nominal wajib diisi');
      bill.manualItems.forEach((it, i) => {
        if (!it.desc.trim() && it.amount === '') return;
        const v = U.parseMoney(it.amount, cur);
        if (v === null) add(`manualItems.${i}.amount`, 'Nominal wajib diisi');
        else if (isNaN(v)) add(`manualItems.${i}.amount`, 'Nominal tidak valid');
        if (!it.desc.trim()) add(`manualItems.${i}.desc`, 'Deskripsi wajib diisi');
      });
    }
    Calc.AMOUNT_KEYS.forEach(k => { if (bad(bill.amounts[k])) add('amounts.' + k, k === 'taxRate' ? 'Persentase pajak tidak valid' : 'Nominal tidak valid'); });
    if (bill.overrideGrand) {
      const g = U.parseMoney(bill.grandManual, cur);
      if (g === null) add('grandManual', 'Grand total wajib diisi');
      else if (isNaN(g) || g < 0) add('grandManual', 'Nominal tidak valid');
    }
    if (!errs.length) {
      const c = Calc.compute(bill);
      if (!(c.grand > 0)) add(bill.overrideGrand ? 'grandManual' : 'items', 'Nominal kosong. Grand total harus lebih dari 0');
    }
    errs.forEach(([p, m]) => showErr(p, m));
    if (errs.length) {
      const first = root.querySelector(`[data-err="${errs[0][0]}"]`);
      if (first) {
        const sec = first.closest('.form-section'); if (sec) sec.classList.add('open');
        first.closest('.field, .form-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      UI.toast(errs[0][1], 'error');
    }
    return !errs.length;
  }

  /* ---------- simpan ---------- */
  function save() {
    if (!validate()) return null;
    bill.number = bill.number.trim();
    const c = Calc.compute(bill);
    if (bill.lockPaid && bill.status === 'LUNAS') bill.amounts.paid = U.rawNum(c.paid);
    bill.status = Calc.deriveStatus(bill, c);
    if (bill.status === 'LUNAS') {
      if (!bill.payDate) bill.payDate = U.today();
      if (!bill.payTime) bill.payTime = U.nowTime();
    }
    if (!bill.autoNote.edited) {
      const n = Calc.autoNoteFor(bill);
      bill.autoNote = { title: n.title, text: n.text, edited: false };
    }
    // bersihkan item kosong
    bill.items = bill.items.filter(it => it.name.trim() || it.price !== '');
    if (!bill.items.length) bill.items = [{ name: '', desc: '', qty: '1', unit: '', price: '', discount: '' }];
    bill.manualItems = bill.manualItems.filter(it => it.desc.trim() || it.amount !== '');
    if (!bill.manualItems.length) bill.manualItems = [{ desc: '', amount: '' }];
    // simpan customer
    saveCustomerOnly(true);
    // data usaha default
    if (saveBizDefault) {
      Store.state.settings.business = U.clone(bill.business);
      Store.saveSettings();
    }
    const saved = Store.saveBill(U.clone(bill));
    Store.gcAssets();
    dirty = false;
    isNew = false;
    const dd = root.querySelector('[data-dirty]'); if (dd) dd.classList.add('hidden');
    // perbarui URL tanpa reload
    history.replaceState(null, '', '#/create?id=' + bill.id);
    document.getElementById('page-title').textContent = 'Edit Bill';
    document.getElementById('page-sub').textContent = bill.number;
    rebuildForm();
    dirty = false; const dd2 = root.querySelector('[data-dirty]'); if (dd2) dd2.classList.add('hidden');
    return saved;
  }

  async function action(act, btn) {
    if (act === 'save' || act === 'save-dl') {
      const saved = save();
      if (!saved) return;
      const s = Store.state.settings;
      const auto = act === 'save-dl' || s.autoDownload;
      BillActions.successModal(saved);
      if (auto) await BillActions.download(saved, act === 'save-dl' ? (s.autoFormat || 'png') : (s.autoFormat || 'png'));
      return;
    }
    if (act === 'preview') {
      const m = UI.modal({ title: 'Preview Bill', size: 'xl', body: `<div class="view-preview"><div class="preview-scaler" data-scaler>${BillView.render(effectiveBill(), { id: 'bill-preview-modal' })}</div></div>` });
      BillActions.fitPreview(m.el.querySelector('[data-scaler]'));
      return;
    }
    if (act === 'print') return BillActions.print(effectiveBill());
    if (act.startsWith('dl-')) return BillActions.download(effectiveBill(), act.slice(3), btn);
    if (act === 'duplicate') {
      const ok = !dirty || await UI.confirm({ title: 'Duplicate bill?', message: 'Form akan disalin menjadi bill baru dengan nomor baru. Perubahan yang belum disimpan pada bill ini tetap ikut disalin.', okText: 'Duplicate' });
      if (!ok) return;
      bill = Calc.normalize(U.clone(bill));
      bill.id = U.uid('bill');
      bill.number = Store.nextNumber(bill.type, new Date().getFullYear());
      bill.createdDate = U.today(); bill.createdTime = U.nowTime(); bill.billDate = U.today();
      if (bill.type === 'INV') bill.dueDate = U.addDays(U.today(), Number(Store.state.settings.dueDays) || 0);
      bill.payments = []; bill.amounts.paid = ''; bill.amounts.dp = '';
      bill.status = bill.type === 'PAY' ? 'LUNAS' : 'MENUNGGU';
      bill.lockPaid = false; bill.payDate = ''; bill.payTime = '';
      if (bill.type === 'PAY') Calc.markPaid(bill);
      bill.autoNote = { title: '', text: '', edited: false };
      bill.createdAt = '';
      isNew = true;
      history.replaceState(null, '', '#/create?type=' + bill.type + '&dup=' + Date.now());
      document.getElementById('page-title').textContent = 'Buat Bill';
      document.getElementById('page-sub').textContent = 'Duplikat — belum disimpan';
      rebuildForm();
      UI.toast(`Bill diduplikasi dengan nomor ${bill.number}. Klik Save untuk menyimpan.`, 'info');
      return;
    }
    if (act === 'reset') {
      const ok = await UI.confirm({ title: 'Reset form?', message: isNew ? 'Semua isian akan dikosongkan kembali.' : 'Perubahan yang belum disimpan akan dibatalkan dan form kembali ke data tersimpan.', okText: 'Reset', danger: true });
      if (!ok) return;
      if (!isNew && Store.getBill(bill.id)) bill = Calc.normalize(U.clone(Store.getBill(bill.id)));
      else { const t = bill.type; bill = Calc.newBill(t); if (bill.lockPaid) Calc.markPaid(bill); }
      rebuildForm();
      dirty = false; const dd = root.querySelector('[data-dirty]'); if (dd) dd.classList.add('hidden');
      UI.toast('Form direset', 'info');
    }
  }

  return {
    title: 'Buat Bill', sub: '',
    render,
    async canLeave() {
      if (!dirty) return true;
      const ok = await UI.confirm({ title: 'Tinggalkan halaman?', message: 'Ada perubahan yang belum disimpan. Yakin ingin keluar tanpa menyimpan?', okText: 'Keluar', cancelText: 'Tetap di sini', danger: true });
      if (ok) dirty = false;
      return ok;
    },
    destroy() {
      if (!root) return;
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange);
      root.removeEventListener('click', onClick);
      fitFn = null;
    },
    isDirty: () => dirty
  };
})();

window.addEventListener('beforeunload', e => {
  if (window.Pages.create && window.Pages.create.isDirty && window.Pages.create.isDirty() && document.body.dataset.page === 'create') {
    e.preventDefault(); e.returnValue = '';
  }
});
