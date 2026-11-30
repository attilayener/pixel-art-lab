'use strict';
let hardwareResult=null;
const hardwarePanel=document.createElement('section');
hardwarePanel.className='boundary-panel hardware-panel';
hardwarePanel.setAttribute('aria-label','ハードウェア色空間・色相シフト・タイル制約・半透明比較');
hardwarePanel.innerHTML=`<div class="replay-title"><div><div class="badge">HARDWARE / COLOR / TILE / BLEND</div><h2>SFC〜PS1 ハードウェア制約と色彩を並べて比べる。</h2><p>色空間スナップ（R33）、色相シフト（R40）、8×8タイル色数制限（R34）、機種固有の半透明合成（R41）を現在の完成品と比較します。</p></div></div>
<div class="general-options hardware-options">
<div><label for="hwPreset">機種プリセット</label><select id="hwPreset">${Object.values(HardwareCore.presets).map(p=>`<option value="${p.id}">${p.label}</option>`).join('')}</select></div>
<div><label for="hwSpace">色空間スナップ（R33）</label><select id="hwSpace">${Object.values(HardwareCore.colorSpaces).map(s=>`<option value="${s.id}">${s.label}</option>`).join('')}</select></div>
<div><label for="hwHueShift">色相シフト（R40）</label><select id="hwHueShift"><option value="off">オフ（通常減色）</option><option value="weak">控えめ（明部暖色・暗部寒色）</option><option value="standard">標準</option><option value="strong">強め</option></select></div>
<div><label for="hwTileLimit">8×8タイル色数上限（R34）</label><select id="hwTileLimit"><option value="0">制限なし</option><option value="15">15色（4bpp標準）</option><option value="8">8色（節約）</option><option value="4">4色（2bpp相当）</option></select></div>
<div><label for="hwBlend">機種固有の半透明確認（R41）</label><select id="hwBlend">${Object.values(HardwareCore.blendModes).map(m=>`<option value="${m.id}">${m.label}</option>`).join('')}</select></div>
<div><label for="hwBlendBg">半透明のテスト背景色</label><input type="color" id="hwBlendBg" value="#30373f" aria-label="半透明テスト背景色"></div>
</div>
<p id="hwReport" role="status" class="hw-report"></p>
<div class="boundary-compare">
<article><h3>現在の完成品（基準）</h3><div class="boundary-preview"><div class="stage"><canvas id="hwBefore"></canvas></div></div><div id="hwPalBefore" class="palette"></div></article>
<article><h3>ハードウェア制約・色彩適用後</h3><div class="boundary-preview"><div class="stage"><canvas id="hwAfter"></canvas></div></div><div id="hwPalAfter" class="palette"></div></article>
</div>
<div class="region-buttons"><label class="check" style="margin:0"><input type="checkbox" id="hwDiff">変更点をピンク表示</label><button id="hwSave" disabled>適用後の原寸PNGを保存（背景非焼込）</button></div>
<p class="replay-note">※ 半透明合成（R41）はテスト背景上での見え方確認専用です。PNG保存時は元の透過を維持したまま、色空間・色相シフト・8×8タイル制限の結果を書き出します。</p>`;
document.querySelector('main').appendChild(hardwarePanel);

function hwHexToRgb(hex){
 const n=parseInt((hex||'#30373f').slice(1),16);
 return [(n>>16)&255,(n>>8)&255,n&255];
}

function hwCurrentSource(){
 if(typeof results==='undefined'||!results.length||!w||!h)return null;
 const cards=[...document.querySelectorAll('#cards .card')];
 let idx=-1;
 cards.forEach((c,i)=>{if(!c.hidden)idx=i;});
 if(idx<0||!results[idx])idx=results.length-1;
 const pal=(typeof stagePalettes!=='undefined'&&stagePalettes?.[idx])||palette;
 return {labels:results[idx],palette:pal};
}

function hardwareRefresh(){
 const src=hwCurrentSource();
 if(!src){hardwareResult=null;document.getElementById('hwSave').disabled=true;return;}
 const opts={
  space:document.getElementById('hwSpace').value,
  hueShift:document.getElementById('hwHueShift').value,
  tileLimit:+document.getElementById('hwTileLimit').value,
  blend:document.getElementById('hwBlend').value
 };
 const res=HardwareCore.run(src.labels,src.palette,w,h,opts);
 hardwareResult={...res,w,h};
 const z=+(document.getElementById('zoom')?.value||2);
 const parKey=document.getElementById('qaPar')?.value||'square';
 const par=(typeof PixelQA!=='undefined'&&PixelQA.parPresets[parKey])||{scaleX:1};
 const dispW=Math.max(1,Math.round(w*z*par.scaleX)),dispH=h*z;
 const bgRgb=hwHexToRgb(document.getElementById('hwBlendBg').value);
 const diffOn=document.getElementById('hwDiff').checked;

 let beforeRgba=PixelCore.rgba(src.labels,src.palette);
 let afterRgba=PixelCore.rgba(res.labels,res.palette);
 if(opts.blend!=='opaque'){
  afterRgba=HardwareCore.applyBlendPreview(afterRgba,w,h,opts.blend,bgRgb);
 }
 if(diffOn){
  const rawAfter=PixelCore.rgba(res.labels,res.palette);
  for(let i=0;i<src.labels.length;i++){
   const p=i*4;
   if(beforeRgba[p]!==rawAfter[p]||beforeRgba[p+1]!==rawAfter[p+1]||beforeRgba[p+2]!==rawAfter[p+2]||beforeRgba[p+3]!==rawAfter[p+3]){
    afterRgba[p]=255;afterRgba[p+1]=91;afterRgba[p+2]=157;afterRgba[p+3]=255;
   }
  }
 }

 for(const [id,rgba] of [['hwBefore',beforeRgba],['hwAfter',afterRgba]]){
  const c=document.getElementById(id);
  c.width=w;c.height=h;c.style.width=dispW+'px';c.style.height=dispH+'px';
  c.getContext('2d').putImageData(new ImageData(rgba,w,h),0,0);
 }
 document.getElementById('hwPalBefore').innerHTML=src.palette.map(p=>`<span class="swatch" title="RGB ${p.join(', ')}" style="background:rgb(${p})"></span>`).join('');
 document.getElementById('hwPalAfter').innerHTML=res.palette.map(p=>`<span class="swatch" title="RGB ${p.join(', ')}" style="background:rgb(${p})"></span>`).join('');

 const r=res.report;
 document.getElementById('hwReport').textContent=`実色数 ${r.uniqueBefore} → ${r.uniqueAfter}（量子化潰れ ${r.collapsedColors}色） ／ 色変化 ${r.colorChangedPixels}px ／ 8×8タイル超過 ${r.overflowBefore} → ${r.overflowAfter}（リマップ ${r.tileRemappedPixels}px）`;
 document.getElementById('hwSave').disabled=false;
}

document.getElementById('hwPreset').onchange=e=>{
 const p=HardwareCore.presets[e.target.value];
 if(p&&p.id!=='custom'){
  document.getElementById('hwSpace').value=p.space;
  document.getElementById('hwHueShift').value=p.hueShift;
  document.getElementById('hwTileLimit').value=String(p.tileLimit);
  document.getElementById('hwBlend').value=p.blend;
 }
 hardwareRefresh();
};
for(const id of ['hwSpace','hwHueShift','hwTileLimit','hwBlend','hwBlendBg','hwDiff']){
 document.getElementById(id).addEventListener('input',hardwareRefresh);
 document.getElementById(id).addEventListener('change',hardwareRefresh);
}
document.getElementById('hwSave').onclick=()=>{
 if(!hardwareResult)return;
 const c=document.createElement('canvas');
 c.width=hardwareResult.w;c.height=hardwareResult.h;
 c.getContext('2d').putImageData(new ImageData(PixelCore.rgba(hardwareResult.labels,hardwareResult.palette),hardwareResult.w,hardwareResult.h),0,0);
 c.toBlob(blob=>{
  if(!blob)return;
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`${typeof currentName!=='undefined'?currentName:'pixel'}-hw-${document.getElementById('hwSpace').value}-${hardwareResult.w}x${hardwareResult.h}.png`;
  a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 },'image/png');
};
