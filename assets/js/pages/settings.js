/* PENGATURAN — data default, pembayaran, tampilan, backup */
window.Pages = window.Pages || {};
window.Pages.settings = (() => {
  const E = U.esc;
  let root, draft, keepDraft = null;

  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  function set(o, p, v) { const ks = p.split('.'); let t = o; ks.slice(0, -1).forEach(k => { t = t[k] = t[k] || {}; }); t[ks[ks.length - 1]] = v; }

  const inp = (p, l, t = 'text', extra = '') => `<div class="field"><label>${l}</label><input type="${t}" data-s="${p}" value="${E(get(draft, p) ?? '')}" ${extra}></div>`;
  const ta = (p, l, span = true) => `<div class="field ${span ? 'span-2' : ''}"><label>${l}</label><textarea rows="2" data-s="${p}">${E(get(draft, p) ?? '')}</textarea></div>`;
  const sel = (p, l, opts) => `<div class="field"><label>${l}</label><select data-s="${p}">${opts.map(([k, v]) => `<option value="${E(k)}" ${String(get(draft, p)) === String(k) ? 'selected' : ''}>${E(v)}</option>`).join('')}</select></div>`;
  const tog = (p, l, d) => `<label class="switch-row"><span class="switch"><input type="checkbox" data-s="${p}" ${get(draft, p) ? 'checked' : ''}><span class="slider"></span></span><span><strong>${l}</strong>${d ? `<span class="muted small d-block">${d}</span>` : ''}</span></label>`;
  function img(p, l) {
    const src = Store.img(get(draft, p));
    return `<div class="field"><label>${l}</label><div class="upload ${src ? 'has' : ''}">
      <div class="upload-thumb">${src ? `<img src="${src}" alt="">` : '<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>'}</div>
      <div class="upload-body"><label class="btn btn-outline sm">Pilih Gambar<input type="file" accept="image/*" data-simg="${p}" hidden></label>${src ? `<button type="button" class="btn btn-ghost sm" data-sclear="${p}">Hapus</button>` : ''}</div>
    </div></div>`;
  }
  const card = (title, body, desc) => `<section class="card set-card"><div class="card-head"><div><h3>${title}</h3>${desc ? `<p class="muted small">${desc}</p>` : ''}</div></div><div class="card-body">${body}</div></section>`;

  function render(view) {
    root = view;
    draft = keepDraft || U.clone(Store.state.settings);
    keepDraft = null;
    const b = 'business.';
    view.innerHTML = `
      <div class="page-head">
        <div><h2>Pengaturan</h2><p class="muted">Data default yang otomatis dipakai saat membuat bill baru.</p></div>
        <button class="btn btn-primary" data-save>Simpan Pengaturan</button>
      </div>
      <div class="settings-grid">
        ${card('Data Usaha Default', `<div class="form-grid">
          ${img(b + 'logo', 'Logo')}
          ${inp(b + 'name', 'Nama Usaha')}${inp(b + 'tagline', 'Tagline')}${inp(b + 'owner', 'Nama Pemilik')}
          ${ta(b + 'address', 'Alamat')}
          ${inp(b + 'city', 'Kota')}${inp(b + 'province', 'Provinsi')}${inp(b + 'zip', 'Kode Pos')}${inp(b + 'country', 'Negara')}
          ${inp(b + 'wa', 'WhatsApp', 'tel')}${inp(b + 'phone', 'Telepon', 'tel')}${inp(b + 'email', 'Email', 'email')}${inp(b + 'website', 'Website')}${inp(b + 'instagram', 'Instagram')}
        </div>`)}
        ${card('Pembayaran Default', `
          <div class="form-grid">
            ${sel('paymentMethod', 'Metode Default', Object.entries(U.METHODS))}
            <div></div>
            ${inp('bank.name', 'Nama Bank')}${inp('bank.number', 'Nomor Rekening')}${inp('bank.holder', 'Nama Rekening')}${inp('bank.branch', 'Cabang')}
            ${sel('ewallet.provider', 'E-Wallet', ['DANA', 'OVO', 'GOPAY', 'SHOPEEPAY', 'LINKAJA', 'LAINNYA'].map(x => [x, x]))}
            ${inp('ewallet.providerOther', 'Nama E-Wallet (lainnya)')}
            ${inp('ewallet.number', 'Nomor E-Wallet')}${inp('ewallet.holder', 'Nama Pemilik E-Wallet')}
            ${img('qris', 'QRIS')}
            <div class="field">${tog('showQris', 'Tampilkan QRIS di bill')}</div>
          </div>`)}
        ${card('Tampilan Bill', `
          <div class="form-grid">
            ${sel('template', 'Template Default', Object.entries(BillView.TEMPLATES).map(([k, t]) => [k, t.name]))}
            ${sel('paper', 'Ukuran Kertas Print / PDF', [['A4', 'A4'], ['LETTER', 'Letter'], ['RECEIPT', 'Receipt (80mm)']])}
          </div>
          <div class="form-grid three">
            <div class="field"><label>Primary Color</label><div class="color-input"><input type="color" data-s="colors.primary" value="${E(draft.colors.primary)}"><code>${E(draft.colors.primary)}</code></div></div>
            <div class="field"><label>Secondary Color</label><div class="color-input"><input type="color" data-s="colors.secondary" value="${E(draft.colors.secondary)}"><code>${E(draft.colors.secondary)}</code></div></div>
            <div class="field"><label>Accent Color</label><div class="color-input"><input type="color" data-s="colors.accent" value="${E(draft.colors.accent)}"><code>${E(draft.colors.accent)}</code></div></div>
          </div>
          <div class="field"><label>Tema Aplikasi</label><div class="seg sm" data-theme-seg><button type="button" data-theme="light" class="${draft.theme !== 'dark' ? 'active' : ''}">Light Mode</button><button type="button" data-theme="dark" class="${draft.theme === 'dark' ? 'active' : ''}">Dark Mode</button></div></div>`)}
        ${card('Nominal & Waktu', `
          <div class="form-grid">
            ${sel('currency', 'Mata Uang Default', Object.keys(U.CURRENCIES).map(k => [k, `${k} (${U.CURRENCIES[k].symbol})`]))}
            ${inp('taxRate', 'Pajak Default (%)', 'text', 'inputmode="decimal"')}
            ${sel('tz', 'Zona Waktu', [['WIB', 'WIB'], ['WITA', 'WITA'], ['WIT', 'WIT'], ['', 'Tanpa label']])}
            ${inp('dueDays', 'Jatuh Tempo Default (hari)', 'number', 'min="0"')}
          </div>`)}
        ${card('Download', `
          ${tog('autoDownload', 'Auto download setelah save', 'Jika ON, file langsung didownload setelah bill berhasil disimpan.')}
          <div class="form-grid">${sel('autoFormat', 'Format Auto Download', [['png', 'PNG'], ['jpg', 'JPG'], ['pdf', 'PDF']])}</div>`)}
        ${card('Teks Default', `
          <div class="form-grid">
            ${ta('footer', 'Footer Message')}
            ${ta('instructions', 'Instruksi Pembayaran')}
            ${ta('terms', 'Terms & Conditions')}
          </div>`)}
        ${card('Catatan Otomatis', `
          <div class="form-grid">
            ${inp('notes.PAY.title', 'Judul — Bill Pembayaran')}<div></div>
            ${ta('notes.PAY.text', 'Isi — Bill Pembayaran')}
            ${inp('notes.INV.title', 'Judul — Bill Tagihan')}<div></div>
            ${ta('notes.INV.text', 'Isi — Bill Tagihan')}
            ${inp('notes.OVERDUE.title', 'Judul — Jatuh Tempo')}<div></div>
            ${ta('notes.OVERDUE.text', 'Isi — Jatuh Tempo')}
          </div>
          <button type="button" class="btn btn-ghost sm" data-reset-notes>Kembalikan teks bawaan</button>`)}
        ${card('Backup & Restore', `
          <p class="muted small mb">Export seluruh data (bill, customer, pengaturan, gambar) ke file JSON, lalu import kembali kapan saja.</p>
          <div class="btn-row">
            <button type="button" class="btn btn-outline" data-export>Export Data (JSON)</button>
            <label class="btn btn-outline">Import Data (JSON)<input type="file" accept="application/json,.json" data-import hidden></label>
            <button type="button" class="btn btn-danger-ghost" data-wipe>Hapus Semua Data</button>
          </div>
          <p class="hint mt">${E(Store.storageUsage())}</p>`)}
      </div>
      <div class="sticky-save only-mobile"><button class="btn btn-primary block" data-save>Simpan Pengaturan</button></div>`;
    view.addEventListener('input', onInput);
    view.addEventListener('change', onChange);
    view.addEventListener('click', onClick);
  }

  function onInput(e) {
    const t = e.target;
    if (!t.dataset.s || t.type === 'checkbox') return;
    set(draft, t.dataset.s, t.value);
    if (t.type === 'color') t.nextElementSibling.textContent = t.value;
  }
  async function onChange(e) {
    const t = e.target;
    if (t.dataset.s && t.type === 'checkbox') set(draft, t.dataset.s, t.checked);
    else if (t.dataset.s) set(draft, t.dataset.s, t.value);
    if (t.dataset.simg) {
      try {
        const data = await U.readImage(t.files[0], t.dataset.simg === 'qris' ? 1200 : 800, true);
        set(draft, t.dataset.simg, Store.putImage(data));
        rerenderKeep();
        UI.toast('Gambar diupload. Klik Simpan Pengaturan.', 'info');
      } catch (err) { UI.toast(err.message, 'error'); }
    }
    if (t.dataset.import !== undefined && t.files[0]) {
      const file = t.files[0];
      try {
        const data = JSON.parse(await file.text());
        const ok = await UI.confirm({ title: 'Import data?', message: `Data saat ini akan diganti dengan isi file "${file.name}" (${(data.bills || []).length} bill, ${(data.customers || []).length} customer).`, okText: 'Import', danger: true });
        if (!ok) { t.value = ''; return; }
        await Store.importData(data);
        document.documentElement.setAttribute('data-theme', Store.state.settings.theme || 'light');
        UI.toast('Data berhasil diimport');
        destroy(); render(root);
      } catch (err) {
        UI.toast('Gagal import: ' + err.message, 'error');
      }
      t.value = '';
    }
  }
  function rerenderKeep() {
    const y = window.scrollY;
    keepDraft = draft;
    destroy();
    render(root);
    window.scrollTo(0, y);
  }

  async function onClick(e) {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.save !== undefined) {
      const tr = U.parseMoney(draft.taxRate, 'USD');
      if (tr !== null && (isNaN(tr) || tr < 0 || tr > 100)) return UI.toast('Pajak default harus 0 - 100', 'error');
      draft.taxRate = tr || 0;
      draft.dueDays = Math.max(0, parseInt(draft.dueDays, 10) || 0);
      Object.assign(Store.state.settings, draft);
      Store.saveSettings();
      Store.gcAssets();
      document.documentElement.setAttribute('data-theme', draft.theme || 'light');
      UI.toast('Pengaturan disimpan');
      return;
    }
    if (t.dataset.theme) {
      draft.theme = t.dataset.theme;
      App.setTheme(t.dataset.theme);
      root.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === t.dataset.theme));
      return;
    }
    if (t.dataset.sclear) { set(draft, t.dataset.sclear, ''); return rerenderKeep(); }
    if (t.dataset.resetNotes !== undefined) { draft.notes = U.clone(Store.DEFAULT_NOTES); return rerenderKeep(); }
    if (t.dataset.export !== undefined) {
      const data = Store.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      U.downloadBlob(blob, `backup-bill-payment-manager-${U.today()}.json`);
      UI.toast('Backup data berhasil diexport');
      return;
    }
    if (t.dataset.wipe !== undefined) {
      const ok = await UI.confirm({ title: 'Hapus semua data?', message: 'Semua bill, customer, pengaturan dan gambar akan dihapus permanen. Export backup terlebih dahulu jika diperlukan.', okText: 'Hapus Semua', danger: true });
      if (!ok) return;
      await Store.resetAll();
      document.documentElement.setAttribute('data-theme', 'light');
      UI.toast('Semua data dihapus');
      destroy(); render(root);
    }
  }

  function destroy() {
    if (!root) return;
    root.removeEventListener('input', onInput);
    root.removeEventListener('change', onChange);
    root.removeEventListener('click', onClick);
  }

  return { title: 'Pengaturan', sub: 'Default bill, pembayaran, backup', render, destroy };
})();
