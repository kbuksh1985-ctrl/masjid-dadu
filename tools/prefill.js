/* Fills every data-i18n element in index.html with the Roman Urdu text from assets/js/i18n.js,
   so the page reads fully without JavaScript and for search engines.
   Run after editing i18n.js:   node tools/prefill.js   */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const ctx = { window: {} };
new Function('window', fs.readFileSync(path.join(root, 'assets/js/i18n.js'), 'utf8'))(ctx.window);
const T = ctx.window.MASJID_I18N.rur;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = s => s.split('**').map((p, i) => i % 2 ? '<b>' + esc(p) + '</b>' : esc(p)).join('');
const file = path.join(root, 'index.html');
let html = fs.readFileSync(file, 'utf8'), missing = [];
html = html.replace(/(<(\w+)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (m, open, tag, key, inner, close) => {
  if (!(key in T)) { missing.push(key); return m; }
  return open + rich(T[key]) + close;
});
html = html.replace(/(<input\b[^>]*\splaceholder=")[^"]*("[^>]*data-i18n-ph="([^"]+)")/g, (m, a, b, key) => T[key] ? a + esc(T[key]) + b : m);
fs.writeFileSync(file, html);
console.log(missing.length ? 'Missing keys: ' + missing.join(', ') : 'index.html filled, no missing keys.');
