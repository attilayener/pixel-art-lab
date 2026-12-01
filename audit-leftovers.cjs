const fs = require('fs'), path = require('path'), dir = __dirname;
global.window = { PIXEL_I18N_DICT: {} };
for (let i = 1; i <= 6; i++) require(path.join(dir, `i18n-dict-${i}.js`));
require(path.join(dir, 'i18n-dict-fix.js'));
require(path.join(dir, 'i18n-extra.js'));
const dict = global.window.PIXEL_I18N_DICT;
const meaningful = /[\u3040-\u30ff\u4e00-\u9faf]/;
const punctuation = /^[\u30fb\u3001\u3002\uff0f\uff5e\uff08\uff09\u300c\u300d\u3000]+$/;
const runs = new Map();
for (const [k, v] of Object.entries(dict)) {
  for (const m of v.match(/[\u3040-\u30ff\u4e00-\u9faf\uff0f\uff5e\u3001\u3002\u30fb]+/g) || []) {
    if (punctuation.test(m)) continue;
    runs.set(m, (runs.get(m) || 0) + 1);
  }
}
console.log('meaningful leftover runs:', runs.size);
for (const [s, n] of [...runs].sort((a, b) => b[0].length - a[0].length)) console.log(n, JSON.stringify(s));
