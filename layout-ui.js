'use strict';
(() => {
 const layout = document.querySelector('.layout');
 const mainSection = layout?.querySelector('section[aria-label="変換結果の比較"]');
 if (!layout || !mainSection) return;

 // Compact header + intro: move demo reset button into header and hide verbose intro
 const header = document.querySelector('header');
 const demoBtn = document.getElementById('demo');
 const intro = document.querySelector('.intro');
 if (header && demoBtn) {
  const localTag = header.querySelector('.local');
  const rightWrap = document.createElement('div');
  rightWrap.className = 'header-actions';
  if (localTag) rightWrap.appendChild(localTag);
  rightWrap.appendChild(demoBtn);
  header.appendChild(rightWrap);
 }
 if (intro) intro.hidden = true;

 // Fold .bottom notice + footer into a compact collapsible help line inside results pane
 const bottomNotice = mainSection.querySelector('.bottom');
 const footer = mainSection.querySelector('footer');
 const helpDetails = document.createElement('details');
 helpDetails.className = 'compact-help';
 const helpSummary = document.createElement('summary');
 helpSummary.textContent = '操作メモ・出力仕様';
 helpDetails.appendChild(helpSummary);
 if (bottomNotice) helpDetails.appendChild(bottomNotice);
 if (footer) helpDetails.appendChild(footer);

 // Wrap tv-controls into a collapsible details block (closed by default to keep results compact)
 if (typeof tvControls !== 'undefined' && tvControls.parentElement) {
  const qaWrap = document.createElement('details');
  qaWrap.className = 'tv-accordion';
  qaWrap.open = false;
  const sum = document.createElement('summary');
  sum.textContent = '表示環境・視認性QA・自動診断（PAR / NTSC / グレースケール / 診断）';
  tvControls.before(qaWrap);
  qaWrap.append(sum, tvControls);
 }

 // Collect current children of mainSection as the "結果比較" pane
 const resultsPane = document.createElement('div');
 resultsPane.className = 'studio-tab-pane';
 resultsPane.id = 'studioPane-results';
 resultsPane.setAttribute('role', 'tabpanel');
 while (mainSection.firstChild) resultsPane.appendChild(mainSection.firstChild);
 resultsPane.appendChild(helpDetails);

 // Helper to create compact sub-tabs inside a pane when multiple large panels share a tab
 function buildSubTabbedPane(paneId, items) {
  const pane = document.createElement('div');
  pane.className = 'studio-tab-pane';
  pane.id = 'studioPane-' + paneId;
  pane.setAttribute('role', 'tabpanel');
  const valid = items.filter(it => it.el);
  if (valid.length <= 1) {
   for (const it of valid) pane.appendChild(it.el);
   return { pane, selectSub: () => {} };
  }
  const subNav = document.createElement('div');
  subNav.className = 'studio-subtabs';
  const subWraps = [];
  const subBtns = [];
  function selectSub(idx) {
   subWraps.forEach((w, i) => { w.hidden = i !== idx; });
   subBtns.forEach((b, i) => { b.classList.toggle('active', i === idx); b.setAttribute('aria-pressed', String(i === idx)); });
   const cur = valid[idx];
   if (cur?.onShow) cur.onShow();
  }
  valid.forEach((it, idx) => {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = 'studio-subtab';
   b.textContent = it.label;
   b.onclick = () => selectSub(idx);
   subNav.appendChild(b);
   subBtns.push(b);

   const wrap = document.createElement('div');
   wrap.className = 'studio-subpane';
   wrap.appendChild(it.el);
   subWraps.push(wrap);
  });
  pane.appendChild(subNav);
  for (const w of subWraps) pane.appendChild(w);
  selectSub(0);
  return { pane, selectSub };
 }

 const subControllers = {};
 const modeBuilt = buildSubTabbedPane('mode', [
  { label: '汎用・処理モード', el: typeof generalControls !== 'undefined' ? generalControls : null },
  { label: '用途別ルール', el: typeof genrePanel !== 'undefined' ? genrePanel : null }
 ]);
 subControllers.mode = modeBuilt.selectSub;

 const brushBuilt = buildSubTabbedPane('brush', [
  { label: '大切な場所を指定', el: typeof regionPanel !== 'undefined' ? regionPanel : null, onShow: () => { if (typeof generalDrawRegions === 'function') generalDrawRegions(); } },
  { label: '境界表現（線・光・陰・色差）', el: typeof boundaryPanel !== 'undefined' ? boundaryPanel : null, onShow: () => { if (typeof boundaryDrawSource === 'function') boundaryDrawSource(); } }
 ]);
 subControllers.brush = brushBuilt.selectSub;

 const personBuilt = buildSubTabbedPane('person', [
  { label: '目・口の位置', el: typeof characterPanel !== 'undefined' ? characterPanel : null, onShow: () => { if (typeof characterDraw === 'function') characterDraw(); } },
  { label: '髪型・毛束', el: typeof hairPanel !== 'undefined' ? hairPanel : null, onShow: () => { if (typeof hairDraw === 'function') hairDraw(); } }
 ]);
 subControllers.person = personBuilt.selectSub;

 const ditherBuilt = buildSubTabbedPane('dither', [
  { label: '640×480 ディザ基本', el: typeof ditherPanel !== 'undefined' ? ditherPanel : null },
  { label: '部位配色・陰影', el: typeof galgamePanel !== 'undefined' ? galgamePanel : null, onShow: () => { if (typeof galgameDraw === 'function') galgameDraw(); } },
  { label: '密度・配置整理', el: typeof placementPanel !== 'undefined' ? placementPanel : null }
 ]);
 subControllers.dither = ditherBuilt.selectSub;

 const personHint = document.createElement('p');
 personHint.className = 'studio-tab-hint';
 personHint.id = 'personModeHint';
 personHint.textContent = '※ 人物モード（「整理・用途」タブ → 処理モード：人物）を選ぶと、目・口・髪の補正パネルが有効になります。';
 personBuilt.pane.prepend(personHint);

 const hardwarePane = document.createElement('div');
 hardwarePane.className = 'studio-tab-pane';
 hardwarePane.id = 'studioPane-hardware';
 hardwarePane.setAttribute('role', 'tabpanel');
 if (typeof hardwarePanel !== 'undefined') hardwarePane.appendChild(hardwarePanel);

 const replayPane = document.createElement('div');
 replayPane.className = 'studio-tab-pane';
 replayPane.id = 'studioPane-replay';
 replayPane.setAttribute('role', 'tabpanel');
 if (typeof replayPanel !== 'undefined') replayPane.appendChild(replayPanel);

 const tabs = [
  { id: 'results', label: '結果比較', pane: resultsPane },
  { id: 'hardware', label: 'ハードウェア・色彩', pane: hardwarePane },
  { id: 'mode', label: '整理・用途', pane: modeBuilt.pane },
  { id: 'brush', label: '領域・境界', pane: brushBuilt.pane },
  { id: 'person', label: '人物・髪', pane: personBuilt.pane },
  { id: 'dither', label: 'ディザ・配置', pane: ditherBuilt.pane },
  { id: 'replay', label: '制作リプレイ', pane: replayPane }
 ];

 const nav = document.createElement('div');
 nav.className = 'studio-tabs workspace-tabs';
 nav.setAttribute('role', 'tablist');
 const panes = {};
 const buttons = {};

 for (const tab of tabs) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'studio-tab';
  btn.id = 'studioTab-' + tab.id;
  btn.setAttribute('role', 'tab');
  btn.setAttribute('aria-controls', tab.pane.id);
  btn.innerHTML = `<span>${tab.label}</span><span class="tab-badge" id="studioBadge-${tab.id}" hidden>ON</span>`;
  btn.onclick = () => selectTab(tab.id);
  nav.appendChild(btn);
  buttons[tab.id] = btn;
  panes[tab.id] = tab.pane;
 }

 const workspaceBox = document.createElement('div');
 workspaceBox.className = 'workspace-body';
 for (const tab of tabs) workspaceBox.appendChild(tab.pane);

 mainSection.append(nav, workspaceBox);

 // Add compact active-mode indicator + quick jump button in the sticky left sidebar
 const aside = layout.querySelector('aside');
 if (aside) {
  const summary = document.createElement('div');
  summary.className = 'sidebar-mode-bar';
  summary.id = 'sidebarModeBar';
  summary.innerHTML = `<span class="label" style="margin:0">現在</span><span id="sidebarModeText" class="sidebar-mode-text">汎用整理</span>`;
  const sourceBox = aside.querySelector('.source');
  if (sourceBox) sourceBox.after(summary);
 }

 function selectTab(id) {
  if (!panes[id]) return;
  for (const tab of tabs) {
   const isOn = tab.id === id;
   buttons[tab.id].classList.toggle('active', isOn);
   buttons[tab.id].setAttribute('aria-selected', String(isOn));
   panes[tab.id].hidden = !isOn;
  }
  if (id === 'results') {
   if (typeof tvUpdate === 'function') tvUpdate();
  } else if (id === 'hardware') {
   if (typeof hardwareRefresh === 'function') hardwareRefresh();
  } else if (id === 'brush') {
   if (typeof generalDrawRegions === 'function') generalDrawRegions();
   if (typeof boundaryDrawSource === 'function') boundaryDrawSource();
  } else if (id === 'person') {
   if (typeof characterDraw === 'function') characterDraw();
   if (typeof hairDraw === 'function') hairDraw();
  } else if (id === 'dither') {
   if (typeof galgameDraw === 'function') galgameDraw();
  } else if (id === 'replay') {
   if (typeof replayRender === 'function') replayRender();
  }
 }

 function updateStudioBadges() {
  const isDither = typeof ditherActive === 'function' && ditherActive();
  const isGenre = typeof genreActive === 'function' && genreActive();
  const isPerson = typeof generalIsPerson === 'function' && generalIsPerson() && !isDither && !isGenre;
  const isBoundary = !!document.getElementById('boundaryEnable')?.checked && !isDither;

  const setBadge = (id, on, text = 'ON') => {
   const el = document.getElementById('studioBadge-' + id);
   if (!el) return;
   el.hidden = !on;
   el.textContent = text;
  };
  const isHw = (document.getElementById('hwSpace')?.value || 'full24') !== 'full24'
   || (document.getElementById('hwHueShift')?.value || 'off') !== 'off'
   || +(document.getElementById('hwTileLimit')?.value || 0) > 0
   || (document.getElementById('hwBlend')?.value || 'opaque') !== 'opaque';
  setBadge('hardware', isHw, '適用');
  setBadge('mode', isGenre, '用途');
  setBadge('brush', isBoundary, '境界ON');
  setBadge('person', isPerson, '有効');
  setBadge('dither', isDither, '固定');

  const personHintEl = document.getElementById('personModeHint');
  if (personHintEl) personHintEl.hidden = isPerson;

  const modeEl = document.getElementById('sidebarModeText');
  if (modeEl) {
   if (isDither) modeEl.textContent = '固定解像度ディザ';
   else if (isGenre) modeEl.textContent = '用途別ルール';
   else if (isPerson) modeEl.textContent = '人物（目・口・髪）';
   else modeEl.textContent = '汎用整理';
  }
 }

 for (const id of ['processingMode', 'genreProfile', 'size', 'boundaryEnable', 'galgameEnable', 'placementEnable', 'hwPreset', 'hwSpace', 'hwHueShift', 'hwTileLimit', 'hwBlend']) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', () => setTimeout(updateStudioBadges, 0));
 }
 const origPersonSelect = document.getElementById('processingMode');
 if (origPersonSelect) {
  origPersonSelect.addEventListener('change', () => {
   if (origPersonSelect.value === 'character') selectTab('person');
  });
 }

 document.addEventListener('click', (e) => {
  const btn = e.target.closest('#generalDecisions button, #hairDecisions button, #boundaryHistory button');
  if (btn) {
   selectTab('replay');
  }
 });

 window.studioSelectTab = selectTab;
 window.studioUpdateBadges = updateStudioBadges;
 selectTab('results');
 updateStudioBadges();
})();
