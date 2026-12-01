// Geliştirme aracı: çevrilmesi gereken Japonca metinleri çıkarır.
const fs = require('fs'), path = require('path'), dir = __dirname;
const files = fs.readdirSync(dir).filter(f => /\.(js|html)$/.test(f) && !f.startsWith('i18n'));
const ja = /[\u3040-\u30ff\u4e00-\u9faf]/;
const litRe = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g;
const set = new Set();
const add = s => {
  s = String(s).trim();
  if (s && ja.test(s) && s.length < 1200) set.add(s);
};
for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of text.match(litRe) || []) {
    const raw = m.slice(1, -1);
    add(raw);
    if (/<[a-z][\s\S]*>/i.test(raw)) {
      // HTML şablonlarındaki metin düğümleri ve etiket öznitelikleri
      for (const t of raw.split(/<[^>]*>/)) add(t);
      for (const a of raw.matchAll(/(?:aria-label|alt|title|placeholder|label|summary)="([^"]*)"/g)) add(a[1]);
    }
  }
  if (f.endsWith('.html')) {
    for (const t of text.split(/<[^>]*>/)) add(t);
    for (const a of text.matchAll(/(?:aria-label|alt|title|placeholder|label|summary)="([^"]*)"/g)) add(a[1]);
  }
}
const arr = [...set].sort((a, b) => b.length - a.length);
fs.writeFileSync(path.join(dir, 'i18n-strings.json'), JSON.stringify(arr, null, 2));
console.log('extracted', arr.length, 'strings');
