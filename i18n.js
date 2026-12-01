/* Türkçe/Japonca arayüz katmanı. Orijinal kaynak metinleri değiştirmez. */
(function () {
  'use strict';
  var DICT = window.PIXEL_I18N_DICT || (window.PIXEL_I18N_DICT = {});
  var JA = /[\u3040-\u30ff\u4e00-\u9faf]/;
  var ATTRS = ['aria-label', 'alt', 'title', 'placeholder', 'label', 'summary'];
  var entries = [];
  var enabled = false;

  // Tam eşleşmeyen metinler için ortak parçalar (son çare).
  var PHRASES = [
    ['画像はこのブラウザー内で処理', 'Görseller bu tarayıcı içinde işlenir'],
    ['原寸PNGを保存', 'orijinal boyutta PNG kaydet'],
    ['現在の仕上がり', 'mevcut sonuç'],
    ['現在の完成品', 'mevcut bitmiş eser'],
    ['現在の結果', 'mevcut sonuç'],
    ['現在の', 'mevcut '],
    ['比較する', 'karşılaştır'],
    ['比較', 'karşılaştırma'],
    ['採用', 'kabul'],
    ['戻す', 'geri al'],
    ['取り消し', 'iptal'],
    ['見送り', 'red'],
    ['オフ', 'kapalı'],
    ['オン', 'açık'],
    ['読み込む', 'yükle'],
    ['保存', 'kaydet'],
    ['指定', 'belirtme'],
    ['保護', 'koruma'],
    ['髪', 'saç'],
    ['瞳', 'gözbebeği'],
    ['肌', 'cilt'],
    ['目', 'göz'],
    ['口', 'ağız'],
    ['色数', 'renk sayısı'],
    ['色面', 'renk alanı'],
    ['境界', 'sınır'],
    ['輪郭', 'kontur'],
    ['線', 'çizgi'],
    ['影', 'gölge'],
    ['陰', 'gölge'],
    ['ブラシ', 'fırça'],
    ['ドット', 'piksel'],
    ['画素', 'piksel'],
    ['候補', 'aday'],
    ['用途別', 'kullanıma özel'],
    ['動画', 'video'],
    ['リプレイ', 'tekrar'],
    ['完成', 'tamamlandı'],
    ['設定', 'ayarlar'],
    ['中表示', 'görüntüleme'],
    ['非表示', 'gizle'],
    ['使用する', 'kullan'],
    ['解除', 'kaldır'],
    ['選択', 'seçim'],
    ['変更', 'değişiklik'],
    ['結果', 'sonuç'],
    ['処理', 'işlem'],
    ['指定なし', 'belirtilmedi'],
    ['推奨サイズにする', 'önerilen boyuta ayarla'],
    ['この位置を使う', 'bu konumu kullan'],
    ['を', ' '],
    ['の', ' '],
    ['へ', ' '],
    ['が', ' '],
    ['で', ' '],
    ['に', ' '],
    ['と', ' '],
    ['も', ' '],
    ['は', ' ']
  ].sort(function (a, b) { return b[0].length - a[0].length; });

  function compile() {
    entries = Object.keys(DICT).map(function (key) {
      var value = DICT[key];
      if (typeof value !== 'string') return null;
      var parts = key.split(/(\$\{[^}]*\})/g);
      if (!parts.some(function (p) { return p.indexOf('${') === 0; })) {
        return { key: key, exact: true, value: value };
      }
      var source = parts.map(function (p) {
        if (p.indexOf('${') === 0) return '([\\s\\S]*?)';
        return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      var index = {};
      parts.filter(function (p) { return p.indexOf('${') === 0; })
        .forEach(function (p, i) { index[p] = i + 1; });
      try { return { key: key, exact: false, re: new RegExp('^' + source + '$'), value: value, index: index }; }
      catch (e) { return null; }
    }).filter(Boolean).sort(function (a, b) { return b.key.length - a.key.length; });
  }

  function fallback(text) {
    var out = text;
    for (var i = 0; i < PHRASES.length; i++) {
      if (out.indexOf(PHRASES[i][0]) !== -1) out = out.split(PHRASES[i][0]).join(PHRASES[i][1]);
    }
    return out;
  }

  function translate(text, depth) {
    depth = depth || 0;
    if (!enabled || typeof text !== 'string' || !JA.test(text)) return text;
    if (Object.prototype.hasOwnProperty.call(DICT, text)) return DICT[text];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e.exact) continue;
      var m = e.re.exec(text);
      if (!m) continue;
      var out = e.value.replace(/\$(\d+)/g, function (_, n) { return m[Number(n)] || ''; });
      var occ = 0;
      return out.replace(/\$\{[^}]*\}/g, function (token) {
        occ++;
        // İçinde çevrilmiş metin olan ifadeler için sıra numarasına düş.
        var i = e.index[token] || (occ <= m.length - 1 ? occ : 0);
        var captured = i ? (m[i] || '') : token;
        return depth < 2 && JA.test(captured) ? translate(captured, depth + 1) : captured;
      });
    }
    return fallback(text);
  }

  var seenText = new WeakMap(), seenAttr = new WeakMap();

  function translateText(node) {
    var v = node.nodeValue;
    if (typeof v !== 'string' || !JA.test(v)) { seenText.delete(node); return; }
    var rec = seenText.get(node);
    if (rec && rec.output === v) return;
    var lead = (v.match(/^\s*/) || [''])[0], trail = (v.match(/\s*$/) || [''])[0];
    var out = lead + translate(v.trim()) + trail;
    seenText.set(node, { original: v, output: out });
    if (out !== v) node.nodeValue = out;
  }

  function translateEl(el) {
    if (!el || el.nodeType !== 1) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute(name)) continue;
      var v = el.getAttribute(name);
      if (!JA.test(v)) continue;
      var rec = seenAttr.get(el);
      if (!rec) { rec = {}; seenAttr.set(el, rec); }
      if (rec[name] === v) continue;
      var out = translate(v);
      rec[name] = out;
      if (out !== v) el.setAttribute(name, out);
    }
  }

  function walk(root) {
    if (!root) return;
    translateEl(root);
    if (root.nodeType === 1) {
      var all = root.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) translateEl(all[i]);
    }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var node;
    while ((node = walker.nextNode())) translateText(node);
  }

  function installObserver() {
    if (!window.MutationObserver) return;
    var observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'childList') {
          for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
        } else if (r.type === 'characterData') {
          translateText(r.target);
        } else if (r.type === 'attributes' && ATTRS.indexOf(r.attributeName) !== -1) {
          translateEl(r.target);
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  function patchCanvas() {
    if (!window.CanvasRenderingContext2D) return;
    var proto = CanvasRenderingContext2D.prototype;
    ['fillText', 'strokeText'].forEach(function (name) {
      var original = proto[name];
      if (typeof original !== 'function' || original.__i18n) return;
      var patched = function (text, x, y) {
        var args = Array.prototype.slice.call(arguments);
        args[0] = translate(text);
        return original.apply(this, args);
      };
      patched.__i18n = true;
      proto[name] = patched;
    });
  }

  function getLang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q === 'tr' || q === 'ja') return q;
    try {
      var saved = localStorage.getItem('pixel-art-lab-lang');
      if (saved === 'tr' || saved === 'ja') return saved;
    } catch (e) { /* file:// */ }
    return 'tr';
  }

  function switchLang(lang) {
    try { localStorage.setItem('pixel-art-lab-lang', lang); } catch (e) { /* yoksay */ }
    var url = new URL(location.href);
    url.searchParams.set('lang', lang);
    location.href = url.toString();
  }

  function addSwitcher(lang) {
    var header = document.querySelector('header');
    if (!header || document.getElementById('i18nSwitch')) return;
    var box = document.createElement('div');
    box.id = 'i18nSwitch';
    box.style.cssText = 'display:flex;gap:4px;align-items:center;flex:0 0 auto';
    box.innerHTML = '<span style="font-size:12px;color:#a8b6c4;margin-right:2px">Dil / 言語</span>' +
      '<button type="button" data-lang="tr" style="padding:5px 10px;font-size:13px">Türkçe</button>' +
      '<button type="button" data-lang="ja" style="padding:5px 10px;font-size:13px">日本語</button>';
    box.querySelectorAll('button').forEach(function (b) {
      var code = b.getAttribute('data-lang');
      b.style.borderColor = code === lang ? '#b9f477' : '#303c47';
      b.style.background = code === lang ? '#25313d' : '#1b242d';
      b.addEventListener('click', function () { switchLang(code); });
    });
    header.appendChild(box);
  }

  function init() {
    compile();
    var lang = getLang();
    enabled = lang === 'tr';
    document.documentElement.lang = lang === 'tr' ? 'tr' : 'ja';
    if (enabled) {
      document.title = translate(document.title);
      patchCanvas();
      walk(document.body);
      installObserver();
    }
    addSwitcher(lang);
  }

  window.PIXEL_I18N = { init: init, translate: translate, lang: getLang() };
  // Canvas yazıları uygulama koddan önce yakalanmalı.
  enabled = getLang() === 'tr';
  if (enabled) patchCanvas();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // Paneller bazı tarayıcılarda ilk gezinin ardından oluşturuluyor.
  function rescan() {
    if (getLang() !== 'tr') return;
    compile();
    walk(document.body);
  }
  window.addEventListener('load', function () { setTimeout(rescan, 0); });
  setTimeout(rescan, 150);
})();
