const fs = require('fs'), path = require('path'), dir = __dirname;
const arr = JSON.parse(fs.readFileSync(path.join(dir, 'i18n-strings.json'), 'utf8'));
const n = 6, size = Math.ceil(arr.length / n);
for (let i = 0; i < n; i++) {
  const part = arr.slice(i * size, (i + 1) * size);
  fs.writeFileSync(path.join(dir, `i18n-chunk-${i + 1}.json`), JSON.stringify(part, null, 2));
  console.log(i + 1, part.length, 'chars', part.join('').length);
}
