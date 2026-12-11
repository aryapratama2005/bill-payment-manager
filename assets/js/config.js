/**
 * KONFIGURASI PENYIMPANAN
 * --------------------------------------------------
 * driver: 'local'  -> localStorage (default, tanpa server)
 * driver: 'api'    -> backend PHP / Node.js + MySQL
 *
 * Contoh untuk backend PHP:
 *   apiBase: 'backend/php/api/index.php'
 * Contoh untuk backend Node.js:
 *   apiBase: 'http://localhost:3000/api'
 */
window.BPM_CONFIG = {
  driver: 'local',
  apiBase: 'backend/php/api/index.php'
};
