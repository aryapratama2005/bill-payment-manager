/* =========================================================
   UI — toast, modal, confirm, dropdown, aksi bill bersama
   ========================================================= */
const UI = (() => {
  const E = U.esc;
  const ICON = {
    x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
    dots: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    receipt: '<svg viewBox="0 0 24 24"><path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    invoice: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>'
  };

  /* ---------- TOAST ---------- */
  function toast(msg, type = 'success', ms = 3200) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<span class="toast-ic">${type === 'error' ? ICON.alert : type === 'info' ? ICON.info : ICON.check}</span><span>${E(msg)}</span>`;
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    const t = setTimeout(close, ms);
    el.addEventListener('click', close);
    function close() {
      clearTimeout(t);
      el.classList.remove('show');
      setTimeout(() => el.remove(), 250);
    }
    return close;
  }

  /* ---------- MODAL ---------- */
  function modal({ title = '', body = '', footer = '', size = 'md', onClose, className = '' } = {}) {
    const root = document.getElementById('modal-root');
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `
      <div class="modal modal-${size} ${className}" role="dialog" aria-modal="true">
        ${title ? `<div class="modal-head"><h3>${title}</h3><button class="icon-btn" data-close aria-label="Tutup">${ICON.x}</button></div>` : ''}
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>`;
    root.appendChild(wrap);
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => wrap.classList.add('show'));
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      wrap.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => {
        wrap.remove();
        if (!root.children.length) document.body.classList.remove('modal-open');
      }, 180);
      onClose && onClose();
    }
    function onKey(e) { if (e.key === 'Escape' && root.lastElementChild === wrap) close(); }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', e => { if (e.target === wrap) close(); });
    wrap.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
    return { el: wrap.querySelector('.modal'), close };
  }

  function confirm({ title = 'Konfirmasi', message = '', okText = 'OK', cancelText = 'Batal', danger = false } = {}) {
    return new Promise(resolve => {
      let result = false;
      const m = modal({
        size: 'sm',
        body: `
          <div class="confirm">
            <div class="confirm-ic ${danger ? 'danger' : ''}">${danger ? ICON.alert : ICON.info}</div>
            <h3>${E(title)}</h3>
            <p class="muted">${E(message)}</p>
          </div>`,
        footer: `<button class="btn btn-ghost" data-close>${E(cancelText)}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${E(okText)}</button>`,
        onClose: () => resolve(result)
      });
      m.el.querySelector('[data-ok]').addEventListener('click', () => { result = true; m.close(); });
    });
  }

  /* ---------- DROPDOWN MENU ---------- */
  let openMenu = null, openedAt = 0;
  function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
  function menu(anchor, items) {
    closeMenu();
    const el = document.createElement('div');
    el.className = 'dropdown';
    el.innerHTML = items.map((it, i) => it === '-' ? '<div class="dd-sep"></div>' :
      `<button data-i="${i}" class="${it.danger ? 'danger' : ''}" ${it.disabled ? 'disabled' : ''}>${E(it.label)}</button>`).join('');
    document.body.appendChild(el);
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = r.right - w, top = r.bottom + 4;
    if (left < 8) left = 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
    el.style.left = left + 'px'; el.style.top = top + 'px';
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      const it = items[+b.dataset.i];
      closeMenu();
      it.action && it.action();
    });
    openMenu = el;
    openedAt = Date.now();
    setTimeout(() => document.addEventListener('mousedown', outside), 0);
    function outside(e) {
      if (openMenu && !openMenu.contains(e.target)) { closeMenu(); document.removeEventListener('mousedown', outside); }
    }
  }
  window.addEventListener('scroll', e => { if (openMenu && !openMenu.contains(e.target) && Date.now() - openedAt > 300) closeMenu(); }, true);
  window.addEventListener('resize', closeMenu);

  function badge(status) {
    const s = U.STATUS[status] || U.STATUS.DRAFT;
    return `<span class="badge badge-${s.cls}">${E(s.label)}</span>`;
  }
  function typeLabel(t) { return t === 'PAY' ? 'Bill Pembayaran' : 'Tagihan / Invoice'; }

  async function busy(btn, fn) {
    if (btn) { btn.disabled = true; btn.classList.add('loading'); }
    try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.classList.remove('loading'); } }
  }

  /* ---------- PILIH JENIS BILL ---------- */
  function chooseType() {
    const m = modal({
      title: 'Buat Bill Baru',
      size: 'md',
      body: `
        <p class="muted mb">Pilih jenis bill yang ingin dibuat.</p>
        <div class="type-grid">
          <button class="type-card" data-type="PAY">
            <span class="type-ic pay">${ICON.receipt}</span>
            <strong>Bill Pembayaran</strong>
            <span class="muted small">Digunakan sebagai bukti pembayaran customer.</span>
            <code>PAY-${new Date().getFullYear()}-xxxxx</code>
          </button>
          <button class="type-card" data-type="INV">
            <span class="type-ic inv">${ICON.invoice}</span>
            <strong>Bill Tagihan / Invoice</strong>
            <span class="muted small">Digunakan untuk memberikan tagihan kepada customer.</span>
            <code>INV-${new Date().getFullYear()}-xxxxx</code>
          </button>
        </div>`
    });
    m.el.querySelectorAll('[data-type]').forEach(b => b.addEventListener('click', () => {
      m.close();
      App.go(`create?type=${b.dataset.type}&new=${Date.now()}`);
    }));
  }

  return { toast, modal, confirm, menu, closeMenu, badge, typeLabel, busy, chooseType, ICON };
})();

/* =========================================================
   BILL ACTIONS — dipakai di dashboard, riwayat, customer, editor
   ========================================================= */
const BillActions = (() => {
  const E = U.esc;

  function refresh() { App.refresh(); }

  async function download(bill, fmt, btn) {
    const close = UI.toast(`Membuat file ${fmt.toUpperCase()}...`, 'info', 20000);
    try {
      await UI.busy(btn, () => Exporter.download(bill, fmt));
      close();
      UI.toast(`${Calc.fileName(bill, fmt === 'jpeg' ? 'jpg' : fmt)} berhasil didownload`);
    } catch (e) {
      close();
      console.error(e);
      UI.toast('Gagal download: ' + e.message, 'error');
    }
  }

  function print(bill) {
    Exporter.print(bill).catch(e => UI.toast('Gagal print: ' + e.message, 'error'));
  }

  function duplicate(id) {
    const src = Store.getBill(id);
    if (!src) return;
    const b = Calc.normalize(U.clone(src));
    b.id = U.uid('bill');
    b.number = Store.nextNumber(b.type, new Date().getFullYear());
    b.createdDate = U.today(); b.createdTime = U.nowTime(); b.billDate = U.today();
    if (b.type === 'INV') b.dueDate = U.addDays(U.today(), Number(Store.state.settings.dueDays) || 0);
    b.payments = [];
    b.amounts.paid = ''; b.amounts.dp = '';
    b.status = b.type === 'PAY' ? 'LUNAS' : 'MENUNGGU';
    b.lockPaid = b.type === 'PAY';
    b.payDate = b.type === 'PAY' ? U.today() : ''; b.payTime = b.type === 'PAY' ? U.nowTime() : '';
    b.autoNote = { ...b.autoNote, edited: false };
    b.createdAt = '';
    if (b.lockPaid) Calc.markPaid(b);
    Store.saveBill(b);
    UI.toast(`Bill diduplikasi menjadi ${b.number}`);
    return b;
  }

  function markPaid(id) {
    const b = Store.getBill(id);
    if (!b) return;
    const before = Calc.compute(b);
    Calc.markPaid(b);
    if (before.sisa > 0) {
      b.payments = b.payments || [];
      b.payments.push({ id: U.uid('pay'), amount: U.rawNum(before.sisa), date: b.payDate, time: b.payTime, method: b.paymentMethod || 'TRANSFER', note: 'Pelunasan (Mark as Paid)' });
    }
    b.autoNote.edited = false;
    Store.saveBill(b);
    UI.toast(`${b.number} ditandai LUNAS`);
    refresh();
  }

  function addPayment(id, after) {
    const b = Store.getBill(id);
    if (!b) return;
    const c = Calc.compute(b);
    const methods = Object.entries(U.METHODS).map(([k, v]) => `<option value="${k}" ${k === b.paymentMethod ? 'selected' : ''}>${v}</option>`).join('');
    const m = UI.modal({
      title: 'Add Payment',
      size: 'md',
      body: `
        <div class="pay-sum">
          <div><span class="muted small">Bill</span><strong>${E(b.number)}</strong></div>
          <div><span class="muted small">Total</span><strong>${U.money(c.grand, b.currency)}</strong></div>
          <div><span class="muted small">Sudah Dibayar</span><strong>${U.money(c.totalPaid, b.currency)}</strong></div>
          <div><span class="muted small">Sisa</span><strong class="text-danger">${U.money(c.sisa, b.currency)}</strong></div>
        </div>
        <form class="form-grid" id="pay-form" novalidate>
          <div class="field span-2">
            <label>Jumlah Pembayaran <span class="req">*</span></label>
            <div class="money-input"><span>${E(U.CURRENCIES[b.currency].symbol)}</span><input type="text" inputmode="decimal" name="amount" value="${U.rawNum(c.sisa)}" autocomplete="off"></div>
            <div class="hint" data-hint></div>
            <div class="field-error" data-err="amount"></div>
          </div>
          <div class="field"><label>Tanggal</label><input type="date" name="date" value="${U.today()}"></div>
          <div class="field"><label>Jam</label><input type="time" name="time" value="${U.nowTime()}"></div>
          <div class="field span-2"><label>Metode</label><select name="method">${methods}</select></div>
          <div class="field span-2"><label>Catatan</label><textarea name="note" rows="2" placeholder="Opsional"></textarea></div>
        </form>`,
      footer: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-save>Simpan Pembayaran</button>`
    });
    const f = m.el.querySelector('#pay-form');
    const hint = m.el.querySelector('[data-hint]');
    const upd = () => {
      const v = U.parseMoney(f.amount.value, b.currency);
      hint.textContent = v === null ? '' : isNaN(v) ? 'Nominal tidak valid' : '= ' + U.money(v, b.currency);
    };
    f.amount.addEventListener('input', upd); upd();
    setTimeout(() => f.amount.focus(), 50);
    const save = () => {
      const v = U.parseMoney(f.amount.value, b.currency);
      const err = m.el.querySelector('[data-err="amount"]');
      if (v === null) { err.textContent = 'Jumlah pembayaran wajib diisi'; return; }
      if (isNaN(v) || v <= 0) { err.textContent = 'Nominal tidak valid'; return; }
      Calc.addPayment(b, { amount: f.amount.value, date: f.date.value || U.today(), time: f.time.value || U.nowTime(), method: f.method.value, note: f.note.value });
      if (!b.autoNote.edited) b.autoNote.edited = false;
      Store.saveBill(b);
      m.close();
      UI.toast(`Pembayaran ${U.money(v, b.currency)} dicatat. Status: ${U.STATUS[b.status].label}`);
      after ? after(b) : refresh();
    };
    f.addEventListener('submit', e => { e.preventDefault(); save(); });
    m.el.querySelector('[data-save]').addEventListener('click', save);
  }

  async function copy(id) {
    const b = Store.getBill(id);
    if (!b) return;
    const ok = await U.copyText(Calc.toText(b));
    UI.toast(ok ? 'Ringkasan bill disalin. Siap ditempel ke WhatsApp.' : 'Gagal menyalin', ok ? 'success' : 'error');
  }

  async function remove(id, after) {
    const b = Store.getBill(id);
    if (!b) return;
    const ok = await UI.confirm({
      title: 'Hapus Bill?',
      message: 'Bill yang sudah dihapus tidak dapat dikembalikan.',
      okText: 'Hapus', cancelText: 'Batal', danger: true
    });
    if (!ok) return;
    Store.deleteBill(id);
    UI.toast(`${b.number} dihapus`);
    after ? after() : refresh();
  }

  /** Modal lihat bill */
  function view(id) {
    const b = Store.getBill(id);
    if (!b) return;
    const c = Calc.compute(b);
    const tz = Store.state.settings.tz;
    const m = UI.modal({
      title: `${E(b.number)} ${UI.badge(b.status)}`,
      size: 'xl',
      className: 'modal-view',
      body: `
        <div class="view-layout">
          <div class="view-preview"><div class="preview-scaler" data-scaler>${BillView.render(b, { id: 'bill-view' })}</div></div>
          <div class="view-side">
            <div class="card-lite">
              <div class="kv"><span>Jenis</span><strong>${UI.typeLabel(b.type)}</strong></div>
              <div class="kv"><span>Customer</span><strong>${E(b.customer.name)}</strong></div>
              <div class="kv"><span>Tanggal</span><strong>${U.fmtDate(b.createdDate)} · ${E(U.fmtTime(b.createdTime, tz))}</strong></div>
              ${b.dueDate ? `<div class="kv"><span>Jatuh Tempo</span><strong>${U.fmtDate(b.dueDate)}</strong></div>` : ''}
              <div class="kv"><span>Total</span><strong>${U.money(c.grand, b.currency)}</strong></div>
              <div class="kv"><span>Sudah Dibayar</span><strong>${U.money(c.totalPaid, b.currency)}</strong></div>
              <div class="kv"><span>Sisa</span><strong class="${c.sisa > 0 ? 'text-danger' : 'text-success'}">${U.money(c.sisa, b.currency)}</strong></div>
              ${b.notes.internal ? `<div class="internal-note"><span class="muted small">Catatan internal (tidak tampil di bill)</span><div>${U.nl2br(b.notes.internal)}</div></div>` : ''}
            </div>
            <div class="card-lite">
              <div class="card-lite-title">Payment History</div>
              ${b.payments && b.payments.length ? `<ol class="pay-list">${b.payments.map((p, i) => `
                <li><div><strong>Pembayaran ${i + 1}</strong><span class="muted small">${U.fmtDate(p.date)} · ${E(p.time || '-')} · ${E(U.METHODS[p.method] || p.method)}</span>${p.note ? `<span class="muted small">${E(p.note)}</span>` : ''}</div><strong>${U.money(p.amount, b.currency)}</strong></li>`).join('')}</ol>`
                : '<p class="muted small">Belum ada pembayaran tercatat.</p>'}
            </div>
            <div class="view-actions">
              <button class="btn btn-primary" data-a="edit">Edit</button>
              <button class="btn btn-outline" data-a="png">PNG</button>
              <button class="btn btn-outline" data-a="jpg">JPG</button>
              <button class="btn btn-outline" data-a="pdf">PDF</button>
              <button class="btn btn-outline" data-a="print">Print</button>
              <button class="btn btn-outline" data-a="dup">Duplicate</button>
              ${c.sisa > 0 && !['DIBATALKAN', 'REFUND'].includes(b.status) ? `<button class="btn btn-outline" data-a="pay">Add Payment</button><button class="btn btn-success" data-a="paid">Mark as Paid</button>` : ''}
              <button class="btn btn-outline" data-a="copy">Copy Bill</button>
              <button class="btn btn-danger-ghost" data-a="del">Delete</button>
            </div>
          </div>
        </div>`
    });
    fitPreview(m.el.querySelector('[data-scaler]'));
    m.el.querySelector('.view-actions').addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (!a) return;
      const act = a.dataset.a;
      if (act === 'edit') { m.close(); App.go('create?id=' + b.id); }
      else if (['png', 'jpg', 'pdf'].includes(act)) download(b, act, a);
      else if (act === 'print') print(b);
      else if (act === 'dup') { const nb = duplicate(b.id); m.close(); App.go('create?id=' + nb.id); }
      else if (act === 'pay') addPayment(b.id, () => { m.close(); view(b.id); refresh(); });
      else if (act === 'paid') { markPaid(b.id); m.close(); view(b.id); }
      else if (act === 'copy') copy(b.id);
      else if (act === 'del') remove(b.id, () => { m.close(); refresh(); });
    });
  }

  /** Skala preview agar muat di kontainer */
  function fitPreview(scaler) {
    if (!scaler) return;
    const fit = () => {
      const bill = scaler.firstElementChild;
      const parent = scaler.parentElement;
      if (!bill || !parent) return;
      const cs = getComputedStyle(parent);
      const avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const w = bill.offsetWidth, h = bill.offsetHeight;
      if (!w || !avail) return;
      const s = Math.min(1, avail / w);
      scaler.style.transform = `scale(${s})`;
      scaler.style.width = w + 'px';
      scaler.style.height = h + 'px';
      scaler.style.marginBottom = (h * s - h) + 'px';
      scaler.style.marginRight = (w * s - w) + 'px';
      scaler.style.marginLeft = Math.max(0, (avail - w * s) / 2) + 'px';
    };
    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(scaler.parentElement);
    const mo = new MutationObserver(() => fit());
    mo.observe(scaler, { childList: true });
    scaler.addEventListener('load', fit, true);
    return fit;
  }

  /** Menu aksi untuk baris tabel */
  function rowMenu(anchor, id) {
    const b = Store.getBill(id);
    if (!b) return;
    const c = Calc.compute(b);
    const unpaid = c.sisa > 0 && !['DIBATALKAN', 'REFUND'].includes(b.status);
    UI.menu(anchor, [
      { label: 'View', action: () => view(id) },
      { label: 'Edit', action: () => App.go('create?id=' + id) },
      '-',
      { label: 'Download PNG', action: () => download(b, 'png') },
      { label: 'Download JPG', action: () => download(b, 'jpg') },
      { label: 'Download PDF', action: () => download(b, 'pdf') },
      { label: 'Print', action: () => print(b) },
      '-',
      { label: 'Duplicate', action: () => { const nb = duplicate(id); App.go('create?id=' + nb.id); } },
      { label: 'Mark as Paid', action: () => markPaid(id), disabled: !unpaid },
      { label: 'Add Payment', action: () => addPayment(id), disabled: !unpaid },
      { label: 'Copy Bill', action: () => copy(id) },
      '-',
      { label: 'Delete', action: () => remove(id), danger: true }
    ]);
  }

  /** Modal sukses setelah simpan */
  function successModal(b) {
    const c = Calc.compute(b);
    const tz = Store.state.settings.tz;
    const m = UI.modal({
      size: 'md',
      body: `
        <div class="success">
          <div class="success-ic">${UI.ICON.check}</div>
          <h3>Bill Berhasil Disimpan</h3>
          <div class="success-grid">
            <div><span>Nomor</span><strong>${E(b.number)}</strong></div>
            <div><span>Tanggal</span><strong>${U.fmtDate(b.createdDate).toUpperCase()}</strong></div>
            <div><span>Jam</span><strong>${E(U.fmtTime(b.createdTime, tz))}</strong></div>
            <div><span>Customer</span><strong>${E(b.customer.name).toUpperCase()}</strong></div>
            <div class="span-2"><span>Total</span><strong class="big">${U.money(c.grand, b.currency)}</strong></div>
          </div>
          <div class="success-actions">
            <button class="btn btn-primary" data-a="png">Download PNG</button>
            <button class="btn btn-outline" data-a="jpg">Download JPG</button>
            <button class="btn btn-outline" data-a="pdf">Download PDF</button>
            <button class="btn btn-outline" data-a="print">Print</button>
            <button class="btn btn-outline" data-a="edit">Edit</button>
            <button class="btn btn-outline" data-a="dup">Duplicate</button>
            <button class="btn btn-dark" data-a="new">Buat Baru</button>
          </div>
        </div>`
    });
    m.el.querySelector('.success-actions').addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (!a) return;
      const act = a.dataset.a;
      if (['png', 'jpg', 'pdf'].includes(act)) download(b, act, a);
      else if (act === 'print') print(b);
      else if (act === 'edit') { m.close(); App.go('create?id=' + b.id); }
      else if (act === 'dup') { const nb = duplicate(b.id); m.close(); App.go('create?id=' + nb.id); }
      else if (act === 'new') { m.close(); UI.chooseType(); }
    });
    return m;
  }

  return { download, print, duplicate, markPaid, addPayment, copy, remove, view, rowMenu, successModal, fitPreview };
})();
