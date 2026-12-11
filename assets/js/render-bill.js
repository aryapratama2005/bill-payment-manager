/* =========================================================
   RENDER BILL — menghasilkan HTML bill (preview, export, print)
   ========================================================= */
const BillView = (() => {
  const E = U.esc;

  const TEMPLATES = {
    minimal: { name: 'Minimal White', desc: 'Bersih, putih, tipografi tegas.' },
    blue: { name: 'Professional Blue', desc: 'Header berwarna brand, cocok untuk invoice bisnis.' },
    black: { name: 'Premium Black', desc: 'Header gelap elegan untuk brand premium.' },
    corporate: { name: 'Modern Corporate', desc: 'Garis aksen samping dan panel info terstruktur.' },
    receipt: { name: 'Simple Receipt', desc: 'Format struk ramping (80mm), cocok untuk bukti bayar.' }
  };

  function methodBlock(b) {
    const m = b.paymentMethod;
    const rows = [];
    let title = U.METHODS[m] || 'Pembayaran';
    if (m === 'TRANSFER' && (b.bank.name || b.bank.number)) {
      if (b.bank.name) rows.push(['Bank', b.bank.name]);
      if (b.bank.number) rows.push(['No. Rekening', `<strong class="mono">${E(b.bank.number)}</strong>`, true]);
      if (b.bank.holder) rows.push(['Atas Nama', b.bank.holder]);
      if (b.bank.branch) rows.push(['Cabang', b.bank.branch]);
    } else if (m === 'EWALLET' && (b.ewallet.number)) {
      const prov = b.ewallet.provider === 'LAINNYA' ? (b.ewallet.providerOther || 'E-Wallet') : b.ewallet.provider;
      title = 'E-Wallet · ' + prov;
      rows.push(['Nomor', `<strong class="mono">${E(b.ewallet.number)}</strong>`, true]);
      if (b.ewallet.holder) rows.push(['Atas Nama', b.ewallet.holder]);
    }
    const qris = b.showQris && b.qris ? Store.img(b.qris) : '';
    if (!rows.length && !qris && !['CASH', 'VA', 'LAINNYA', 'QRIS'].includes(m)) return '';
    return `
      <div class="b-pay">
        <div class="b-label">Metode Pembayaran</div>
        <div class="b-pay-title">${E(title)}</div>
        ${rows.length ? `<table class="b-kv">${rows.map(r => `<tr><td>${E(r[0])}</td><td>${r[2] ? r[1] : E(r[1])}</td></tr>`).join('')}</table>` : ''}
        ${qris ? `<div class="b-qris"><img src="${qris}" alt="QRIS"><span>Scan QRIS untuk membayar</span></div>` : ''}
      </div>`;
  }

  function itemsTable(b, c) {
    const cur = b.currency;
    if (b.inputMode === 'manual') {
      const rows = c.lines.map((l, i) => `
        <tr><td class="c-no">${i + 1}</td><td>${U.nl2br(l.desc) || '<span class="b-muted">-</span>'}</td><td class="num">${U.money(l.total, cur)}</td></tr>`).join('');
      return `<table class="b-items">
        <thead><tr><th class="c-no">#</th><th>Description</th><th class="num">Nominal</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="3" class="b-empty">Belum ada item</td></tr>'}</tbody></table>`;
    }
    const hasDisc = c.lines.some(l => l.discount);
    const rows = c.lines.map((l, i) => `
      <tr>
        <td class="c-no">${i + 1}</td>
        <td><div class="b-item-name">${E(l.name) || '<span class="b-muted">-</span>'}</div>${l.desc ? `<div class="b-item-desc">${U.nl2br(l.desc)}</div>` : ''}</td>
        <td class="num">${formatQty(l.qty)}${l.unit ? ' ' + E(l.unit) : ''}</td>
        <td class="num">${U.money(l.price, cur)}</td>
        ${hasDisc ? `<td class="num">${l.discount ? '-' + U.money(l.discount, cur) : '-'}</td>` : ''}
        <td class="num"><strong>${U.money(l.total, cur)}</strong></td>
      </tr>`).join('');
    return `<table class="b-items">
      <thead><tr><th class="c-no">#</th><th>Description</th><th class="num">Qty</th><th class="num">Price</th>${hasDisc ? '<th class="num">Discount</th>' : ''}<th class="num">Total</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="${hasDisc ? 6 : 5}" class="b-empty">Belum ada item</td></tr>`}</tbody></table>`;
  }
  function formatQty(q) {
    return Number.isInteger(q) ? String(q) : String(q).replace('.', ',');
  }

  function summary(b, c) {
    const cur = b.currency;
    const R = [];
    R.push(['Subtotal', c.subtotal]);
    if (c.discount) R.push(['Diskon', -c.discount]);
    if (c.tax) R.push([`Pajak${c.taxRate && !(b.inputMode === 'manual' && b.amounts.tax !== '') ? ` (${String(c.taxRate).replace('.', ',')}%)` : ''}`, c.tax]);
    if (c.service) R.push(['Service Fee', c.service]);
    if (c.admin) R.push(['Admin Fee', c.admin]);
    if (c.extra) R.push(['Biaya Tambahan', c.extra]);
    if (c.shipping) R.push(['Ongkir', c.shipping]);
    const rows = R.map(r => `<tr><td>${E(r[0])}</td><td class="num">${U.money(r[1], cur)}</td></tr>`).join('');
    const after = [];
    if (c.dp) after.push(['Uang Muka / DP', c.dp]);
    if (c.paid || b.type === 'PAY') after.push(['Sudah Dibayar', c.paid]);
    return `
      <div class="b-summary">
        <table class="b-sum">${rows}</table>
        <div class="b-grand"><span>GRAND TOTAL</span><strong>${U.money(c.grand, cur)}</strong></div>
        <table class="b-sum b-sum-after">
          ${after.map(r => `<tr><td>${E(r[0])}</td><td class="num">${U.money(r[1], cur)}</td></tr>`).join('')}
          <tr class="b-sisa ${c.sisa > 0 ? 'due' : 'ok'}"><td>Sisa Tagihan</td><td class="num">${U.money(c.sisa, cur)}</td></tr>
        </table>
      </div>`;
  }

  function paymentLog(b) {
    if (!b.showPaymentLog || !b.payments || !b.payments.length) return '';
    const tz = Store.state.settings.tz;
    return `
      <div class="b-section">
        <div class="b-label">Riwayat Pembayaran</div>
        <table class="b-items b-log">
          <thead><tr><th>#</th><th>Tanggal</th><th>Jam</th><th>Metode</th><th class="num">Nominal</th></tr></thead>
          <tbody>${b.payments.map((p, i) => `<tr><td>${i + 1}</td><td>${U.fmtDate(p.date)}</td><td>${E(U.fmtTime(p.time, tz))}</td><td>${E(U.METHODS[p.method] || p.method)}</td><td class="num">${U.money(p.amount, b.currency)}</td></tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function render(b, opts = {}) {
    const id = opts.id || 'bill-preview';
    const c = Calc.compute(b);
    const st = U.STATUS[b.status] || U.STATUS.DRAFT;
    const tz = Store.state.settings.tz;
    const biz = b.business || {};
    const cus = b.customer || {};
    const logo = Store.img(biz.logo);
    const col = b.colors || {};
    const tpl = TEMPLATES[b.template] ? b.template : 'blue';
    const isPay = b.type === 'PAY';
    const note = b.autoNote && b.autoNote.edited ? b.autoNote : Calc.autoNoteFor(b);

    const addrLine = [biz.address, biz.city, biz.province, biz.zip, biz.country].filter(Boolean).join(', ');
    const contact = [
      biz.wa && `WA ${biz.wa}`, biz.phone && `Telp ${biz.phone}`, biz.email, biz.website, biz.instagram && `IG ${biz.instagram}`
    ].filter(Boolean);
    const cusAddr = [cus.address, cus.city, cus.province, cus.country].filter(Boolean).join(', ');

    const meta = [
      ['No. Bill', b.number],
      ['Tanggal', U.fmtDate(b.createdDate)],
      ['Jam', U.fmtTime(b.createdTime, tz)]
    ];
    if (b.billDate && b.billDate !== b.createdDate) meta.push(['Tgl. Tagihan', U.fmtDate(b.billDate)]);
    if (b.dueDate) meta.push(['Jatuh Tempo', U.fmtDate(b.dueDate)]);
    if (b.ref) meta.push(['Reference', b.ref]);
    if (b.po) meta.push(['PO Number', b.po]);
    if (b.payDate && (b.status === 'LUNAS' || isPay)) meta.push(['Tgl. Bayar', `${U.fmtDate(b.payDate)}${b.payTime ? ' · ' + U.fmtTime(b.payTime, tz) : ''}`]);

    const style = `--bp:${col.primary || '#1d4ed8'};--bs:${col.secondary || '#0f172a'};--ba:${col.accent || '#f59e0b'}`;

    return `
    <div class="bill tpl-${tpl} st-${st.cls}" id="${id}" style="${style}">
      <div class="b-head">
        <div class="b-brand">
          ${logo ? `<img class="b-logo" src="${logo}" alt="Logo">` : ''}
          <div class="b-brand-text">
            <div class="b-biz">${E(biz.name) || '<span class="b-muted">Nama Usaha</span>'}</div>
            ${biz.tagline ? `<div class="b-tagline">${E(biz.tagline)}</div>` : ''}
            ${addrLine ? `<div class="b-addr">${E(addrLine)}</div>` : ''}
            ${contact.length ? `<div class="b-contact">${contact.map(E).join(' <span class="dot">•</span> ')}</div>` : ''}
          </div>
        </div>
        <div class="b-title-wrap">
          <div class="b-title">${E(b.title || (isPay ? 'PAYMENT RECEIPT' : 'INVOICE'))}</div>
          <div class="b-number">${E(b.number)}</div>
        </div>
      </div>

      <div class="b-body">
        <div class="b-top">
          <div class="b-billto">
            <div class="b-label">${isPay ? 'Diterima Dari' : 'Bill To'}</div>
            <div class="b-cus">${E(cus.name) || '<span class="b-muted">Nama Customer</span>'}</div>
            ${cus.company ? `<div class="b-cus-co">${E(cus.company)}</div>` : ''}
            ${cus.wa ? `<div>WA ${E(cus.wa)}</div>` : ''}
            ${cus.phone && cus.phone !== cus.wa ? `<div>Telp ${E(cus.phone)}</div>` : ''}
            ${cus.email ? `<div>${E(cus.email)}</div>` : ''}
            ${cusAddr ? `<div class="b-cus-addr">${E(cusAddr)}</div>` : ''}
          </div>
          <div class="b-meta-wrap">
            <div class="b-status">
              <div class="b-status-big">${E(st.big)}</div>
              <div class="b-status-sub">${E(st.bigSub)}</div>
            </div>
            <table class="b-meta">${meta.map(m => `<tr><td>${E(m[0])}</td><td>${E(m[1])}</td></tr>`).join('')}</table>
          </div>
        </div>

        ${itemsTable(b, c)}

        <div class="b-bottom">
          <div class="b-left">
            ${methodBlock(b)}
            ${b.notes.instructions ? `<div class="b-section"><div class="b-label">Instruksi Pembayaran</div><div class="b-text">${U.nl2br(b.notes.instructions)}</div></div>` : ''}
          </div>
          ${summary(b, c)}
        </div>

        ${note && (note.title || note.text) ? `
        <div class="b-note">
          ${note.title ? `<div class="b-note-title">${E(note.title)}</div>` : ''}
          ${note.text ? `<div class="b-note-text">${U.nl2br(note.text)}</div>` : ''}
        </div>` : ''}

        ${paymentLog(b)}

        ${b.notes.customer ? `<div class="b-section"><div class="b-label">Catatan</div><div class="b-text">${U.nl2br(b.notes.customer)}</div></div>` : ''}
        ${b.notes.terms ? `<div class="b-section"><div class="b-label">Terms & Conditions</div><div class="b-text small">${U.nl2br(b.notes.terms)}</div></div>` : ''}

      </div>

      <div class="b-foot">
        ${b.notes.footer ? `<div>${U.nl2br(b.notes.footer)}</div>` : ''}
        <div class="b-foot-meta">${E(b.number)} · Dibuat ${U.fmtDate(b.createdDate)} ${E(U.fmtTime(b.createdTime, tz))}</div>
      </div>
    </div>`;
  }

  return { render, TEMPLATES };
})();
