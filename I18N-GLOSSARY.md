# Çeviri sözlüğü / kurallar

Bu proje bir piksel sanatı karşılaştırma uygulamasıdır. Japonca arayüz metinlerini Türkçeye çeviriyorsun.

## Zorunlu kurallar
1. Anahtar (key) **tam olarak** verilen Japonca metin olmalı; tek karakter bile değiştirme.
2. `${...}` içindeki ifadeler **aynen korunmalı** (ör. `${r.name}`, `${w} × ${h}`). Birden fazla placeholder varsa Türkçe cümlede istediğin yere koyabilirsin ama adı/şekli değiştirme.
3. HTML etiketleri, `id=`, `class=`, `value=`, `for=`, `aria-hidden` gibi teknik öznitelikler korunmalı. Görünen metin ve `aria-label` / `alt` / `title` / `placeholder` metinleri çevrilebilir.
4. Sayılar, birimler (px, ms, %, bit), kod adları (R33, R34, R40, R41), donanım adları (PC-98, SFC, CPS, MD, Saturn, PS1), format adları (PNG, MP4, WebM), kısaltmalar (PAR, NTSC, HUD, AI, RGB444, RGB555, RGB333, YIQ, YUV, Worker) aynen kalır.
5. Çıktı geçerli JavaScript olmalı: `Object.assign(window.PIXEL_I18N_DICT, { "jp": "tr", ... });` çift tırnaklı JSON benzeri dizeler. Kaçış karakterlerini (`\"`, `\\`, `\n`) doğru kullan, son elemandan sonra virgül koyma.
6. Çeviri doğal, kısa ve arayüz düzenine uygun Türkçe olmalı. Gereksiz açıklama ekleme.

## Terimler
| Japonca | Türkçe |
| --- | --- |
| ドット絵 / ドット | piksel sanatı / piksel |
| 原寸PNG | orijinal boyutta PNG |
| 減色 | renk azaltma |
| 多色数 / 少色数 | çok renkli / az renkli |
| 共通パレット | ortak palet |
| ディザ | dither |
| 整理 | düzenleme / iyileştirme |
| 候補 | aday |
| 採用 / 戻す・取り消し | kabul et / geri al |
| 見送り | reddet / uygulamama |
| 保護ブラシ | koruma fırçası |
| 重要箇所・大切な場所 | önemli bölge |
| 色面 | renk yüzeyi / renk alanı |
| 輪郭 | kontur |
| 境界 | sınır / kenar |
| 線 | çizgi |
| 陰・影 | gölge / sert gölge |
| 髪 | saç |
| 瞳 | gözbebeği |
| 目元 / 口元 | göz çevresi / ağız çevresi |
| 毛束 | saç tutamı |
| 仕上がり / 完成品 | sonuç / bitmiş eser |
| 制作リプレイ・制作動画 | üretim tekrarı / üretim videosu |
| 手 | adım / hamle |
| ブラシで指定する | fırça ile işaretle |
| 読み込む | yükle |
| サンプル | örnek |
| オフ | kapalı |
| 控えめ / 標準 / 多め | hafif / standart / yoğun |
| 強さ | yoğunluk / güç |
| 表示倍率 | görüntüleme ölçeği |
| 色数の上限 | maksimum renk sayısı |
| 縦横比 | en-boy oranı |
| 透過 | şeffaflık |
| 市松 | dama(deseni) |
| 滲み | yayılma (kanama) |
| 発光膨張 | parlama yayılması |
| 視認性QA | okunabilirlik QA |
| 診断 | tanılama |
| 孤立ドット | yalıtık piksel |
| 機種プリセット | cihaz hazır ayarı |
| 色空間スナップ | renk uzayı hizalama |
| 色相シフト | renk tonu kayması |
| タイル色数上限 | tile renk sınırı |
| 半透明合成 | yarı saydam birleştirme |
| スライド | slayt |
| ショーケース | vitrin / gösterim |
| 用途別 | kullanım alanına göre |
| 小キャラ | küçük karakter |
| 大きな人物画 | büyük karakter illüstrasyonu |
| 背景 | arka plan |
| メカ・小物 | meka / aksesuar |
| ギャルゲーCG | galge CG'si |
| 固定解像度 | sabit çözünürlük |
| 推定し直す | yeniden tahmin et |
| この位置を使う | bu konumu kullan |
| 元画像 | orijinal görsel |
