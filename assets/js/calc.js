/* =========================================================
   CALC — model bill, perhitungan total & status otomatis
   Semua nominal disimpan sebagai TEKS MENTAH seperti diketik
   pengguna (contoh "2500000"), lalu diparse saat dihitung.
   ========================================================= */
const Calc = (() => {
  const AMOUNT_KEYS = ['subtotal', 'discount', 'taxRate', 'tax', 'service', 'admin', 'extra', 'shipping', 'dp', 'paid', 'sisa'];

  function newBill(type = 'INV') {
    const s = Store.state.settings;
    const d = U.today();
    const t = U.nowTime();
    const isPay = type === 'PAY';
    return {
      id: U.uid('bill'),
      type,
      number: Store.nextNumber(type, new Date().getFullYear()),
      title: isPay ? 'PAYMENT RECEIPT' : 'INVOICE',
      ref: '', po: '',
      createdDate: d, createdTime: t,
      billDate: d,
      dueDate: isPay ? '' : U.addDays(d, Number(s.dueDays) || 0),
      payDate: isPay ? d : '', payTime: isPay ? t : '',
      currency: s.currency || 'IDR',
      status: isPay ? 'LUNAS' : 'MENUNGGU',
      lockPaid: isPay,
      template: s.template || 'blue',
      colors: U.clone(s.colors),
      business: U.clone(s.business),
      customerId: '',
      customer: { name: '', company: '', wa: '', phone: '', email: '', address: '', city: '', province: '', country: '', note: '' },
      inputMode: 'auto',
      items: [{ name: '', desc: '', qty: '1', unit: '', price: '', discount: '' }],
      manualItems: [{ desc: '', amount: '' }],
      amounts: { subtotal: '', discount: '', taxRate: s.taxRate ? String(s.taxRate) : '', tax: '', service: '', admin: '', extra: '', shipping: '', dp: '', paid: '', sisa: '' },
      overrideGrand: false,
      grandManual: '',
      payments: [],
      paymentMethod: s.paymentMethod || 'TRANSFER',
      bank: U.clone(s.bank),
      ewallet: U.clone(s.ewallet),
      qris: s.qris || '',
      showQris: s.showQris !== false,
      autoNote: { title: '', text: '', edited: false },
      notes: { customer: '', internal: '', instructions: s.instructions || '', terms: s.terms || '', footer: s.footer || '' },
      signature: U.clone(s.signature),
      showPaymentLog: true,
      createdAt: '', updatedAt: ''
    };
  }

  /** lengkapi bill lama dengan field baru */
  function normalize(b) {
    const base = newBillShape(b.type);
    const out = { ...base, ...b };
    ['customer', 'amounts', 'bank', 'ewallet', 'autoNote', 'notes', 'signature', 'colors', 'business'].forEach(k => {
      out[k] = { ...base[k], ...(b[k] || {}) };
    });
    out.items = Array.isArray(b.items) ? b.items : base.items;
    out.manualItems = Array.isArray(b.manualItems) ? b.manualItems : base.manualItems;
    out.payments = Array.isArray(b.payments) ? b.payments : [];
    return out;
  }
  function newBillShape(type) {
    // bentuk dasar tanpa memengaruhi counter
    const s = Store.state.settings;
    return {
      type, number: '', title: type === 'PAY' ? 'PAYMENT RECEIPT' : 'INVOICE', ref: '', po: '',
      createdDate: '', createdTime: '', billDate: '', dueDate: '', payDate: '', payTime: '',
      currency: 'IDR', status: 'DRAFT', lockPaid: false, template: 'blue', colors: U.clone(s.colors), business: U.clone(s.business),
      customerId: '', customer: { name: '', company: '', wa: '', phone: '', email: '', address: '', city: '', province: '', country: '', note: '' },
      inputMode: 'auto', items: [], manualItems: [], amounts: Object.fromEntries(AMOUNT_KEYS.map(k => [k, ''])),
      overrideGrand: false, grandManual: '', payments: [], paymentMethod: 'TRANSFER',
      bank: { name: '', number: '', holder: '', branch: '' }, ewallet: { provider: 'DANA', providerOther: '', number: '', holder: '' },
      qris: '', showQris: true, autoNote: { title: '', text: '', edited: false },
      notes: { customer: '', internal: '', instructions: '', terms: '', footer: '' },
      signature: { name: '', title: '', sign: '', stamp: '', showSign: false, showStamp: false }, showPaymentLog: true
    };
  }

  const num = (raw, cur) => {
    const v = U.parseMoney(raw, cur);
    return v === null || isNaN(v) ? 0 : v;
  };
  const isSet = (raw, cur) => {
    const v = U.parseMoney(raw, cur);
    return v !== null && !isNaN(v);
  };
  const round = n => Math.round(n * 100) / 100;

  /** Hitung semua total bill */
  function compute(b) {
    const cur = b.currency;
    const a = b.amounts || {};
    let lines; let itemsSum = 0;

    if (b.inputMode === 'manual') {
      lines = (b.manualItems || []).map(it => {
        const total = num(it.amount, cur);
        itemsSum += total;
        return { desc: it.desc, amount: total, total };
      });
    } else {
      lines = (b.items || []).map(it => {
        const qty = num(it.qty, 'USD'); // qty memakai titik desimal
        const price = num(it.price, cur);
        const discount = num(it.discount, cur);
        const total = round(qty * price - discount);
        itemsSum += total;
        return { name: it.name, desc: it.desc, qty, unit: it.unit, price, discount, total };
      });
    }
    itemsSum = round(itemsSum);

    const manual = b.inputMode === 'manual';
    const subtotal = manual && isSet(a.subtotal, cur) ? num(a.subtotal, cur) : itemsSum;
    const discount = num(a.discount, cur);
    const taxRate = num(a.taxRate, 'USD');
    const taxBase = subtotal - discount;
    const tax = manual && isSet(a.tax, cur) ? num(a.tax, cur) : round(taxBase * taxRate / 100);
    const service = num(a.service, cur);
    const admin = num(a.admin, cur);
    const extra = num(a.extra, cur);
    const shipping = num(a.shipping, cur);
    const calcGrand = round(taxBase + tax + service + admin + extra + shipping);
    const grand = b.overrideGrand && isSet(b.grandManual, cur) ? num(b.grandManual, cur) : calcGrand;
    const dp = num(a.dp, cur);
    let paid = num(a.paid, cur);
    if (b.lockPaid && b.status === 'LUNAS') paid = Math.max(round(grand - dp), 0);
    const totalPaid = round(dp + paid);
    const sisa = manual && isSet(a.sisa, cur) ? num(a.sisa, cur) : Math.max(round(grand - totalPaid), 0);

    return { lines, itemsSum, subtotal, discount, taxRate, tax, service, admin, extra, shipping, calcGrand, grand, dp, paid, totalPaid, sisa };
  }

  /** Status otomatis berdasarkan pembayaran & jatuh tempo */
  function deriveStatus(b, c) {
    c = c || compute(b);
    const s = b.status;
    if (['DRAFT', 'DIBATALKAN', 'REFUND'].includes(s)) return s;
    if (c.grand > 0 && c.sisa <= 0) return 'LUNAS';
    if (c.totalPaid > 0 && c.sisa > 0) {
      if (b.dueDate && b.dueDate < U.today()) return 'JATUH_TEMPO';
      return 'SEBAGIAN';
    }
    if (b.dueDate && b.dueDate < U.today() && c.sisa > 0) return 'JATUH_TEMPO';
    if (s === 'MENUNGGU' || s === 'BELUM_LUNAS') return s;
    return b.type === 'INV' ? 'MENUNGGU' : 'BELUM_LUNAS';
  }

  /** Catatan otomatis sesuai jenis & status */
  function autoNoteFor(b) {
    const n = Store.state.settings.notes || Store.DEFAULT_NOTES;
    if (b.status === 'JATUH_TEMPO') return n.OVERDUE;
    if (b.type === 'PAY') return n.PAY;
    return n.INV;
  }

  /** Terapkan pembayaran lunas: isi tanggal & jam pembayaran otomatis */
  function markPaid(b) {
    const c = compute({ ...b, lockPaid: false });
    b.amounts.paid = U.rawNum(Math.max(c.grand - c.dp, 0));
    b.status = 'LUNAS';
    b.lockPaid = true;
    if (!b.payDate) b.payDate = U.today();
    if (!b.payTime) b.payTime = U.nowTime();
  }

  /** Tambah pembayaran sebagian */
  function addPayment(b, p) {
    const cur = b.currency;
    const amount = U.parseMoney(p.amount, cur);
    const c0 = compute({ ...b, lockPaid: false });
    b.payments = b.payments || [];
    b.payments.push({ id: U.uid('pay'), amount: U.rawNum(amount), date: p.date, time: p.time, method: p.method, note: p.note || '' });
    b.amounts.paid = U.rawNum(round(c0.paid + amount));
    b.lockPaid = false;
    if (['DRAFT', 'DIBATALKAN', 'REFUND'].includes(b.status)) b.status = 'MENUNGGU';
    const c = compute(b);
    b.status = deriveStatus(b, c);
    if (b.status === 'LUNAS') { b.payDate = p.date; b.payTime = p.time; }
  }

  /** Nama file download: INV-2026-00001-BUDI-SANTOSO.png */
  function fileName(b, ext) {
    return `${(b.number || 'BILL').replace(/[^\w-]+/g, '-')}-${U.slug(b.customer && b.customer.name)}.${ext}`;
  }

  /** Teks ringkas untuk copy / WhatsApp */
  function toText(b) {
    const c = compute(b);
    const cur = b.currency;
    const st = U.STATUS[b.status] || U.STATUS.DRAFT;
    const tz = Store.state.settings.tz;
    const L = [];
    L.push(`*${b.title || (b.type === 'PAY' ? 'PAYMENT RECEIPT' : 'INVOICE')}*`);
    if (b.business.name) L.push(b.business.name);
    L.push('');
    L.push(`No. Bill : ${b.number}`);
    L.push(`Tanggal  : ${U.fmtDate(b.createdDate)} ${U.fmtTime(b.createdTime, tz)}`);
    if (b.type === 'INV' && b.dueDate) L.push(`Jatuh Tempo : ${U.fmtDate(b.dueDate)}`);
    L.push(`Customer : ${b.customer.name}${b.customer.company ? ' (' + b.customer.company + ')' : ''}`);
    L.push('');
    c.lines.forEach((l, i) => {
      if (b.inputMode === 'manual') L.push(`${i + 1}. ${l.desc || '-'} — ${U.money(l.total, cur)}`);
      else L.push(`${i + 1}. ${l.name || '-'} (${l.qty} x ${U.money(l.price, cur)}) — ${U.money(l.total, cur)}`);
    });
    L.push('');
    L.push(`Grand Total : *${U.money(c.grand, cur)}*`);
    if (c.totalPaid) L.push(`Sudah Dibayar : ${U.money(c.totalPaid, cur)}`);
    L.push(`Sisa Tagihan : ${U.money(c.sisa, cur)}`);
    L.push(`Status : ${st.label.toUpperCase()}`);
    if (b.paymentMethod === 'TRANSFER' && b.bank.number) {
      L.push('');
      L.push(`Transfer: ${b.bank.name} ${b.bank.number} a.n. ${b.bank.holder}`);
    }
    if (b.paymentMethod === 'EWALLET' && b.ewallet.number) {
      L.push('');
      L.push(`${b.ewallet.provider === 'LAINNYA' ? b.ewallet.providerOther : b.ewallet.provider}: ${b.ewallet.number} a.n. ${b.ewallet.holder}`);
    }
    return L.join('\n');
  }

  return { newBill, normalize, compute, deriveStatus, autoNoteFor, markPaid, addPayment, fileName, toText, AMOUNT_KEYS };
})();
