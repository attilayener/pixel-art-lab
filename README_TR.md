# Piksel Sanatı Karşılaştırma Laboratuvarı — Türkçe sürüm

Bu sürümün deposu: https://github.com/attilayener/pixel-art-lab  
Canlı demo: https://attilayener.github.io/pixel-art-lab/  
Orijinal proje: https://github.com/ishiki-emo/pixel-art-lab (Japonca arayüz).

Bu klasör, kaynak kodun **orijinalini değiştirmeden** çalışma zamanında Türkçe çeviri uygulayan bir sürümdür. Böylece orijinal testler ve algoritmalar birebir korunur.

## Çalıştırma

```bat
node build.cjs
```

Çıktı: `dist/index.html` (tek dosya, tüm JS/CSS/görsel gömülü). Dosyayı tarayıcıda açın.

Arayüzün sağ üstündeki **Türkçe / 日本語** düğmeleriyle dil değiştirilebilir. Tercih `localStorage`'a kaydedilir; ayrıca `?lang=tr` / `?lang=ja` parametresiyle de açılabilir. Varsayılan dil Türkçedir.

## Nasıl çalışır

- `i18n-prelude.js` sözlük nesnesini oluşturur.
- `i18n-dict-1.js` … `i18n-dict-6.js` Japonca→Türkçe eşleşmelerini içerir (`${...}` yer tutucuları korunur).
- `i18n.js` şunları yapar:
  - DOM'daki metin düğümlerini ve `aria-label` / `alt` / `title` / `placeholder` özniteliklerini çevirir,
  - sonradan eklenen öğeleri `MutationObserver` ile yakalar,
  - `CanvasRenderingContext2D.fillText` / `strokeText` üzerinden canvas yazılarını çevirir,
  - dil değiştiriciyi başlığa ekler.

Çeviri kapsamını doğrulamak için:

```bat
node verify-i18n.cjs
```

Kaynak testleri değişmedi; hepsi orijinal Japonca metinlerle çalışmaya devam eder:

```bat
node check.cjs
node character-check.cjs
node relation-check.cjs
node hair-check.cjs
node camera-check.cjs
node general-check.cjs
node dither-check.cjs
node galgame-check.cjs
node placement-check.cjs
node genre-check.cjs
node boundary-check.cjs
node qa-check.cjs
node hardware-check.cjs
node showcase-check.cjs
node knowledge-check.cjs
```

`extract-strings.cjs` ve `make-chunks.cjs` yalnızca geliştirme sırasında çevrilmetin listesini üretmek için kullanıldı; uygulama tarafından yüklenmezler.

## Notlar

- Algoritma, dosya adları, `id` değerleri, `value` değerleri ve teknik terimler (PAR, RGB444, R33/R34/R40/R41, PC-98, SFC, CPS, NTSC, dither) çevrilmez.
- Çeviri, arayüz ve açıklama metinlerini kapsar; algoritmanın karar gerekçeleri de Türkçe görünür.
- Orijinal projenin bilinen tasarım sınırlamaları (prototip aşaması, AI/semantik anlama yok, global değişkenler) aynen geçerlidir.
