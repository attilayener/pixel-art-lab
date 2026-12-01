// Sözlük değerlerinde `${...}` içinde kalan Japonca parçaları düzeltir.
const fs = require('fs'), path = require('path'), dir = __dirname;
global.window = { PIXEL_I18N_DICT: {} };
for (let i = 1; i <= 6; i++) require(path.join(dir, `i18n-dict-${i}.js`));
const dict = global.window.PIXEL_I18N_DICT;
const REPL = [
  ['ドラッグして保護範囲を指定', 'Sürükleyerek koruma alanını belirt'],
  ['人物の補助補正あり', 'kişi yardımcı düzeltmesi açık'],
  ['顔の位置指定なし', 'yüz konumu belirtilmedi'],
  ['元画像の形・位置との誤差', 'orijinal görselin şekil ve konum hatası'],
  ["'密度','継ぎ目','少数ドット'", "'Yoğunluk','Ek yeri','Seyrek piksel'"],
  ["'控えめに':'多めに'", "'hafifçe':'daha fazla'"],
  ['少数ドット', 'seyrek piksel'],
  ['継ぎ目', 'ek yeri'],
  ['密度', 'yoğunluk'],
  ['控えめに', 'hafifçe'],
  ['多めに', 'daha fazla']
].sort((a, b) => b[0].length - a[0].length);
const meaningful = /[\u3040-\u30ff\u4e00-\u9faf]/;
const fixes = {};
for (const [key, value] of Object.entries(dict)) {
  let out = value;
  for (const [jp, tr] of REPL) out = out.split(jp).join(tr);
  out = out.replace(/・/g, ', ').replace(/／/g, '/');
  if (out !== value) fixes[key] = out;
}
const body = Object.entries(fixes).map(([k, v]) =>
  '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)
).join(',\n');
fs.writeFileSync(path.join(dir, 'i18n-dict-fix.js'),
  'Object.assign(window.PIXEL_I18N_DICT, {\n' + body + '\n});\n');
console.log('fixes:', Object.keys(fixes).length);
