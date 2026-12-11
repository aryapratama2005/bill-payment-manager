/* =========================================================
   UTILS — format, parse, tanggal, helper DOM
   ========================================================= */
const U = (() => {
  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  const CURRENCIES = {
    IDR: { locale: 'id-ID', symbol: 'Rp', decimals: 0, thousand: '.', decimal: ',' },
    USD: { locale: 'en-US', symbol: '$', decimals: 2, thousand: ',', decimal: '.' },
    SGD: { locale: 'en-SG', symbol: 'S$', decimals: 2, thousand: ',', decimal: '.' },
    MYR: { locale: 'ms-MY', symbol: 'RM', decimals: 2, thousand: ',', decimal: '.' },
    EUR: { locale: 'de-DE', symbol: '€', decimals: 2, thousand: '.', decimal: ',' }
  };

  const STATUS = {
    DRAFT: { label: 'Draft', cls: 'draft', big: 'DRAFT', bigSub: 'DRAFT' },
    MENUNGGU: { label: 'Menunggu Pembayaran', cls: 'waiting', big: 'UNPAID', bigSub: 'MENUNGGU PEMBAYARAN' },
    BELUM_LUNAS: { label: 'Belum Lunas', cls: 'unpaid', big: 'UNPAID', bigSub: 'BELUM LUNAS' },
    SEBAGIAN: { label: 'Sebagian Dibayar', cls: 'partial', big: 'PARTIALLY PAID', bigSub: 'SEBAGIAN DIBAYAR' },
    LUNAS: { label: 'Lunas', cls: 'paid', big: 'PAID', bigSub: 'LUNAS' },
    JATUH_TEMPO: { label: 'Jatuh Tempo', cls: 'overdue', big: 'OVERDUE', bigSub: 'JATUH TEMPO' },
    DIBATALKAN: { label: 'Dibatalkan', cls: 'cancel', big: 'CANCELLED', bigSub: 'DIBATALKAN' },
    REFUND: { label: 'Refund', cls: 'refund', big: 'REFUNDED', bigSub: 'REFUND' }
  };

  const METHODS = {
    TRANSFER: 'Transfer Bank', QRIS: 'QRIS', EWALLET: 'E-Wallet', CASH: 'Cash', VA: 'Virtual Account', LAINNYA: 'Lainnya'
  };

  const pad = (n, l = 2) => String(n).padStart(l, '0');

  /** Tanggal hari ini -> YYYY-MM-DD (waktu lokal) */
  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function nowTime() {
    const d = new Date();
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function addDays(dateStr, days) {
    const d = parseDate(dateStr) || new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function parseDate(s) {
    if (!s) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  /** 2026-09-26 -> 26 September 2026 */
  function fmtDate(s) {
    const d = parseDate(s);
    if (!d) return '-';
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  function fmtDateShort(s) {
    const d = parseDate(s);
    if (!d) return '-';
    return `${pad(d.getDate())} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
  }
  function fmtTime(t, tz) {
    if (!t) return '-';
    return tz ? `${t} ${tz}` : t;
  }

  /** Format angka mentah jadi mata uang, contoh 2500000 -> "Rp 2.500.000" */
  function money(value, cur = 'IDR') {
    const c = CURRENCIES[cur] || CURRENCIES.IDR;
    const n = Number(value) || 0;
    const neg = n < 0;
    const fixed = Math.abs(n).toFixed(c.decimals);
    let [int, dec] = fixed.split('.');
    int = int.replace(/\B(?=(\d{3})+(?!\d))/g, c.thousand);
    const body = dec ? `${int}${c.decimal}${dec}` : int;
    return `${neg ? '-' : ''}${c.symbol} ${body}`;
  }

  /**
   * Parse input nominal bebas (hasil ketik / paste) ke angka.
   * Menerima: "2500000", "2.500.000", "Rp 2.500.000", "2,500,000.50", "1.5jt" (tidak)
   * Mengembalikan: number, null (kosong) atau NaN (tidak valid)
   */
  function parseMoney(input, cur = 'IDR') {
    if (input === null || input === undefined) return null;
    let s = String(input).trim();
    if (s === '') return null;
    s = s.replace(/^(rp|idr|usd|sgd|myr|eur|rm|s\$|\$|€)\s*/i, '').replace(/\s+/g, '');
    if (!/^-?[\d.,]+$/.test(s)) return NaN;
    const c = CURRENCIES[cur] || CURRENCIES.IDR;
    const neg = s.startsWith('-');
    if (neg) s = s.slice(1);
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    let normalized;
    if (lastDot > -1 && lastComma > -1) {
      // dua jenis pemisah: yang terakhir = desimal
      const decSep = lastDot > lastComma ? '.' : ',';
      const thSep = decSep === '.' ? ',' : '.';
      normalized = s.split(thSep).join('').replace(decSep, '.');
    } else if (lastDot > -1 || lastComma > -1) {
      const sep = lastDot > -1 ? '.' : ',';
      const parts = s.split(sep);
      // jika semua grup setelah pemisah = 3 digit -> pemisah ribuan
      const looksThousands = parts.length > 1 && parts.slice(1).every(p => p.length === 3);
      if (looksThousands && (parts.length > 2 || sep === c.thousand || c.decimals === 0)) {
        normalized = parts.join('');
      } else if (parts.length === 2) {
        normalized = parts[0] + '.' + parts[1];
      } else {
        return NaN;
      }
    } else {
      normalized = s;
    }
    const n = Number(normalized);
    if (!isFinite(n)) return NaN;
    return neg ? -n : n;
  }

  /** nilai angka -> teks mentah untuk ditampilkan di input (tanpa format ribuan) */
  function rawNum(n) {
    if (n === null || n === undefined || n === '' || isNaN(n)) return '';
    return String(Math.round(Number(n) * 100) / 100);
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }

  function uid(prefix = 'id') {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function slug(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toUpperCase() || 'CUSTOMER';
  }
  function debounce(fn, ms = 150) {
    let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }
  function $(sel, root = document) { return root.querySelector(sel); }
  function $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

  /** Baca file gambar -> dataURL, diperkecil agar hemat penyimpanan */
  function readImage(file, maxSize = 900, keepPng = true) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve(null);
      if (!/^image\//.test(file.type)) return reject(new Error('File harus berupa gambar'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Gagal membaca file'));
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width: w, height: h } = img;
          const ratio = Math.min(1, maxSize / Math.max(w, h));
          w = Math.round(w * ratio); h = Math.round(h * ratio);
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          const isSvg = file.type === 'image/svg+xml';
          resolve(keepPng || isSvg ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.92));
        };
        img.onerror = () => reject(new Error('Gambar tidak valid'));
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
      return ok;
    }
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return {
    MONTHS, CURRENCIES, STATUS, METHODS, pad, today, nowTime, addDays, parseDate, fmtDate, fmtDateShort, fmtTime,
    money, parseMoney, rawNum, esc, nl2br, uid, clone, slug, debounce, $, $$, readImage, copyText, downloadBlob
  };
})();
