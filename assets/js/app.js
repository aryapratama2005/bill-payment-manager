/* =========================================================
   APP — router, tema, sidebar, inisialisasi
   ========================================================= */
const Pages = window.Pages || {};

const App = (() => {
  let current = null;
  let currentKey = '';

  function parseHash() {
    const h = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const params = Object.fromEntries(new URLSearchParams(qs || ''));
    return { route: path || 'dashboard', params };
  }

  function go(path) {
    const target = '#/' + path;
    if (location.hash === target) render(true);
    else location.hash = target;
  }

  async function render(force) {
    const { route, params } = parseHash();
    const key = location.hash;
    if (!force && key === currentKey) return;
    // konfirmasi jika editor punya perubahan belum disimpan
    if (current && current.canLeave && !(await current.canLeave())) {
      history.replaceState(null, '', currentKey);
      return;
    }
    currentKey = key;
    const page = Pages[route] || Pages.dashboard;
    if (current && current.destroy) current.destroy();
    current = page;
    UI.closeMenu();
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.toggle('active', a.dataset.route === (Pages[route] ? route : 'dashboard')));
    document.getElementById('page-title').textContent = page.title;
    document.getElementById('page-sub').textContent = page.sub || '';
    document.body.dataset.page = Pages[route] ? route : 'dashboard';
    const view = document.getElementById('view');
    view.innerHTML = '';
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    page.render(view, params);
    closeSidebar();
    updateStorageInfo();
  }

  /** render ulang halaman aktif (setelah data berubah) */
  function refresh() {
    if (current && current.refresh) current.refresh();
    else if (current && current !== Pages.create) render(true);
    updateStorageInfo();
  }

  function updateStorageInfo() {
    const el = document.getElementById('storage-info');
    if (el) el.textContent = Store.storageUsage();
  }

  /* ---------- tema ---------- */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    Store.state.settings.theme = t;
    Store.saveSettings();
  }
  function toggleTheme() {
    setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  }

  /* ---------- sidebar mobile ---------- */
  function openSidebar() { document.body.classList.add('sidebar-open'); }
  function closeSidebar() { document.body.classList.remove('sidebar-open'); }

  /* ---------- jam ---------- */
  function tick() {
    const d = new Date();
    const el = document.getElementById('clock');
    if (el) el.textContent = `${U.fmtDate(U.today())} · ${U.pad(d.getHours())}:${U.pad(d.getMinutes())} ${Store.state.settings.tz || ''}`;
  }

  /** perbarui status jatuh tempo semua bill */
  function refreshStatuses() {
    let changed = false;
    Store.state.bills = Store.state.bills.map(b => {
      const nb = Calc.normalize(b);
      const st = Calc.deriveStatus(nb);
      if (st !== nb.status) { nb.status = st; changed = true; }
      return nb;
    });
    if (changed) Store.saveAllBills();
  }

  async function init() {
    await Store.load();
    document.documentElement.setAttribute('data-theme', Store.state.settings.theme || 'light');
    refreshStatuses();
    document.getElementById('btn-theme').addEventListener('click', toggleTheme);
    document.getElementById('btn-menu').addEventListener('click', openSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebar);
    document.getElementById('btn-new-top').addEventListener('click', () => UI.chooseType());
    window.addEventListener('hashchange', () => render());
    tick(); setInterval(tick, 15000);
    setInterval(() => { refreshStatuses(); }, 60 * 60 * 1000);
    render(true);
  }

  return { init, go, refresh, render, setTheme };
})();

document.addEventListener('DOMContentLoaded', App.init);
