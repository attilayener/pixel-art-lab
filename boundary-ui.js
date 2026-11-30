'use strict';
let boundaryResult=null,boundarySource=null,boundaryStrokes=[],boundaryUndo=[],boundaryView=null,boundaryDrawing=null,boundaryReplayBase=null,boundaryReplayModel=null;
const boundaryPanel=document.createElement('section');boundaryPanel.className='boundary-panel';boundaryPanel.setAttribute('aria-label','境界表現の調整');
boundaryPanel.innerHTML=`<div class="replay-title"><div><div class="badge">BOUNDARY / OPTIONAL</div><h2>境界を、線・光・陰・色差で仕上げる。</h2><p>全体の方針に、部分の上書きと保護を重ねます。AIを使わない追加処理です。</p></div><label class="check"><input id="boundaryEnable" type="checkbox">境界表現をオン</label></div>
<div id="boundarySettings"><div class="general-options">
<div><label for="boundaryPolicy">全体の方針</label><select id="boundaryPolicy"><option value="crisp">くっきり</option><option value="soft">柔らかく</option><option value="blend">背景になじませる（固定背景用）</option></select></div>
<div><label for="boundaryLine">輪郭の基本</label><select id="boundaryLine"><option value="colored">素材に合わせた色線</option><option value="dark">濃い線</option><option value="minimal">線を控える</option></select></div>
<div><label for="boundaryStrength">処理の強さ</label><select id="boundaryStrength"><option value="gentle">控えめ</option><option value="standard" selected>標準</option></select></div>
<div><label for="boundaryBackground">使用する背景</label><select id="boundaryBackground"><option value="variable">未指定・変化する背景</option><option value="fixed">固定の単色背景</option></select><input type="color" id="boundaryBg" value="#808080" aria-label="固定背景色"></div>
<div><label for="boundaryLight">縁の光の方向</label><select id="boundaryLight"><option value="none">指定なし</option><option value="-135">左上</option><option value="-90">上</option><option value="-45">右上</option><option value="0">右</option><option value="45">右下</option><option value="90">下</option><option value="135">左下</option><option value="180">左</option></select><label class="check"><input id="boundaryRim" type="checkbox">全体の縁の光を試す</label></div></div>
<div class="region-layout"><div><canvas id="boundarySourceCanvas" width="640" height="430" aria-label="境界の表現と保護を元画像に塗って指定" tabindex="0"></canvas><p class="boundary-legend">線：青／光：黄／陰：紫／色差：緑／保護：赤。枠は処理対象の境界候補です。</p></div><div>
<label for="boundaryTool">部分への上書き</label><select id="boundaryTool"><option value="1">線で表す</option><option value="2">光で表す</option><option value="3">陰で表す</option><option value="4">色差で表す</option><option value="protect">保護する</option><option value="erase">部分指定を消す</option><option value="unprotect">この機能の保護を消す</option></select>
<label for="boundaryIntent">指定の強さ</label><select id="boundaryIntent"><option value="prefer">優先する（悪化したら戻す）</option><option value="fixed">固定する（別方式へ切り替えない）</option></select>
<label for="boundaryBrush">ブラシの大きさ</label><input id="boundaryBrush" type="range" min="1" max="12" value="4"><div class="region-buttons"><button id="boundaryUndo">1つ戻す</button><button id="boundaryClear">部分指定と保護を解除</button></div>
<p>境界付近をざっくり塗ってください。「固定」は表現方式の指定です。改善する候補がなければ現状を維持します。既存の保護は、このパネルから解除できません。</p></div></div></div>
<p id="boundaryReport" role="status">オフ：これまでの結果を使用します。</p>
<div id="boundaryComparison" hidden><div class="boundary-compare"><article><h3>現在の仕上がり</h3><div class="boundary-preview"><div class="stage"><canvas id="boundaryBefore"></canvas></div></div></article><article><h3>境界表現を適用</h3><div class="boundary-preview"><div class="stage"><canvas id="boundaryAfter"></canvas></div></div></article></div>
<div class="region-buttons"><label class="check"><input type="checkbox" id="boundaryDiff">変更点を表示</label><button id="boundarySave">境界表現の原寸PNGを保存</button></div><details><summary>採用・見送り・適用できなかった場所</summary><p>表情や部位の意味は自動認識しません。元の色、隣接する色面との分離、指定表現への近さを評価します。数値は美的な正解ではありません。</p><ol id="boundaryHistory"></ol></details></div>
<p class="replay-note">同じサイズ・パレット・透過配置で比較します。制作動画は実際の候補と採否を抜粋し、右の完成画像まで再生します。PC-98の固定解像度モードでは非適用です。固定背景は表示・評価用で、PNGは元の透過を保ちます。</p>`;
replayPanel.before(boundaryPanel);
const boundarySettingIds=['boundaryPolicy','boundaryLine','boundaryStrength','boundaryBackground','boundaryBg','boundaryLight','boundaryRim'];
function boundaryConfig(){const hex=$('boundaryBg').value;return {enabled:$('boundaryEnable').checked&&!ditherActive(),policy:$('boundaryPolicy').value,lineStyle:$('boundaryLine').value,strength:$('boundaryStrength').value,background:$('boundaryBackground').value,bgColor:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),light:$('boundaryLight').value==='none'?null:+$('boundaryLight').value*Math.PI/180,rim:$('boundaryRim').checked};}
function boundarySnapshot(){return {values:Object.fromEntries(['boundaryEnable',...boundarySettingIds].map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value])),strokes:structuredClone(boundaryStrokes)};}
let boundaryLastSettings=null;
function boundaryRemember(){boundaryUndo.push(boundarySnapshot());if(boundaryUndo.length>40)boundaryUndo.shift();}
function boundarySyncSettings(){const fixed=$('boundaryBackground').value==='fixed';$('boundaryBg').disabled=!fixed;const blend=$('boundaryPolicy').querySelector('[value="blend"]');blend.disabled=!fixed;if(!fixed&&$('boundaryPolicy').value==='blend')$('boundaryPolicy').value='soft';$('boundaryRim').disabled=$('boundaryLight').value==='none';}
function boundaryDrawSource(maps){
 if(!source)return;const c=$('boundarySourceCanvas'),g=c.getContext('2d'),s=Math.min((c.width-24)/source.width,(c.height-24)/source.height);boundaryView={x:(c.width-source.width*s)/2,y:(c.height-source.height*s)/2,s};const v=boundaryView;g.fillStyle='#10151b';g.fillRect(0,0,c.width,c.height);g.drawImage(source,v.x,v.y,source.width*s,source.height*s);
 maps=maps||BoundaryCore.raster(boundaryStrokes,w,h);const colors=['','#55baff88','#ffe16a88','#c695ff88','#9ce98988'];
 for(let i=0;i<w*h;i++){const m=maps.mode[i],p=maps.protect[i];if(!m&&!p)continue;g.fillStyle=p?'#ff827a99':colors[m];g.fillRect(v.x+i%w/w*source.width*s,v.y+Math.floor(i/w)/h*source.height*s,source.width*s/w,source.height*s/h);}
 // Sparse candidate marks show geometric boundaries, not named semantic parts.
 if(boundaryResult){g.strokeStyle='#ffffff55';for(const d of boundaryResult.history.filter((_,i)=>i%Math.max(1,Math.ceil(boundaryResult.history.length/120))===0))g.strokeRect(v.x+d.x/w*source.width*s,v.y+d.y/h*source.height*s,source.width*s/w,source.height*s/h);}
}
function boundaryRefresh(){
 if(!source||!results.length)return;
 if(boundarySource!==source){boundarySource=source;boundaryStrokes=[];boundaryUndo=[];boundaryLastSettings=boundarySnapshot();}
 boundarySyncSettings();const config=boundaryConfig(),enabled=config.enabled;
 $('boundarySettings').classList.toggle('boundary-inactive',!enabled);$('boundaryComparison').hidden=!enabled;
 boundaryResult=null;
 if(!enabled){$('boundaryReport').textContent=ditherActive()?'固定解像度モードでは非適用です。指定は保持しています。':'オフ：これまでの結果を使用します。指定は保持しています。';boundaryDrawSource();return;}
 const index=generalIsPerson()&&!genreActive()?4:2,original=results[index],pal=stagePalettes?.[index]||palette,maps=BoundaryCore.raster(boundaryStrokes,w,h),roles=generalRoleMap(w,h),protect=Uint8Array.from(mask,(v,i)=>v||roles[i]===1?1:0);
 boundaryResult=BoundaryCore.run(original,pal,w,h,config,maps,protect,roles);boundaryResult.palette=pal;
 boundaryDrawComparison();tvUpdate();boundaryDrawSource(maps);const r=boundaryResult.report;
 $('boundaryReport').textContent=`境界候補 ${r.edges}px / 変更 ${r.changed}px / 採用 ${r.accepted}・戻す ${r.rejected} / 保護 ${r.protected}px / 指定範囲に境界なし ${r.noBoundary}px / 指定を適用できず現状維持 ${r.unsatisfied}px`+(r.lightMismatch?` / 光方向と異なる部分指定 ${r.lightMismatch}px`:'');
 const list=$('boundaryHistory');list.replaceChildren();
 const entries=[...boundaryResult.history.map(d=>({i:d.indices[0],text:(d.accepted?'採用：':'戻す：')+d.label+' — '+d.reason,d})),...boundaryResult.failures.map(d=>({i:d.i,text:'現状維持：'+BoundaryCore.names[d.mode]+' — '+d.reason}))];
 for(const entry of entries.slice(0,150)){const li=document.createElement('li'),button=document.createElement('button');button.textContent=`(${entry.i%w}, ${Math.floor(entry.i/w)}) ${entry.text}`;button.onclick=()=>{const event=replayData?.events.findIndex(e=>e.boundaryIndex===entry.i&&e.kind==='trial');if(event>=0){replaySeek(event+1);$('replayScene').scrollIntoView({block:'center',behavior:'smooth'});}};li.append(button);list.append(li);}
 if(entries.length>150){const li=document.createElement('li');li.textContent=`表示は先頭150件。全${entries.length}件の採否を集計しています。`;list.append(li);}
}
function boundaryDrawComparison(){if(!boundaryResult)return;const z=+$('zoom').value,config=boundaryConfig();for(const [id,labels] of [['boundaryBefore',boundaryResult.base],['boundaryAfter',boundaryResult.adaptive]]){const c=$(id);c.width=w;c.height=h;c.style.width=w*z+'px';c.style.height=h*z+'px';const pixels=core.rgba(labels,boundaryResult.palette);if(id==='boundaryAfter'&&$('boundaryDiff').checked)for(let i=0;i<labels.length;i++)if(labels[i]!==boundaryResult.base[i])pixels.set([255,91,157,255],i*4);c.getContext('2d').putImageData(new ImageData(pixels,w,h),0,0);c.parentElement.style.background=config.background==='fixed'?$('boundaryBg').value:'';} }
function boundaryDecorateReplay(data,model){boundaryReplayBase=data;boundaryReplayModel=model;return BoundaryCore.appendReplay(data,boundaryResult,w,h);}
function boundaryUpdate(){boundaryRefresh();if(boundaryReplayBase&&results.length&&!genreWorker)replaySet(base,palette,w,h,[],currentName,boundaryReplayModel,boundaryReplayBase);}
function boundaryCancelRecording(){if(replayRecording)replayCancelVideo('境界表現の設定が変わったため録画を中止しました。');}
$('boundaryEnable').onchange=()=>{boundaryCancelRecording();if(boundaryLastSettings)boundaryUndo.push(structuredClone(boundaryLastSettings));boundaryLastSettings=boundarySnapshot();boundaryUpdate();};
for(const id of boundarySettingIds)$(id).onchange=()=>{boundaryCancelRecording();if(boundaryLastSettings)boundaryUndo.push(structuredClone(boundaryLastSettings));boundarySyncSettings();boundaryLastSettings=boundarySnapshot();boundaryUpdate();};
$('boundaryUndo').onclick=()=>{if(!boundaryUndo.length)return;boundaryCancelRecording();const old=boundaryUndo.pop();boundaryStrokes=old.strokes;for(const [id,value]of Object.entries(old.values)){if($(id).type==='checkbox')$(id).checked=value;else $(id).value=value;}boundaryLastSettings=boundarySnapshot();boundaryUpdate();};
$('boundaryClear').onclick=()=>{boundaryRemember();boundaryStrokes=[];boundaryLastSettings=boundarySnapshot();boundaryUpdate();};
function boundaryPoint(e){const c=$('boundarySourceCanvas'),r=c.getBoundingClientRect(),v=boundaryView;if(!v)return null;const x=((e.clientX-r.left)*c.width/r.width-v.x)/(v.s*source.width),y=((e.clientY-r.top)*c.height/r.height-v.y)/(v.s*source.height);return x>=0&&x<=1&&y>=0&&y<=1?{x,y}:null;}
$('boundarySourceCanvas').addEventListener('pointerdown',e=>{if(!boundaryConfig().enabled)return;const p=boundaryPoint(e);if(!p)return;boundaryCancelRecording();boundaryRemember();boundaryDrawing={tool:$('boundaryTool').value,fixed:$('boundaryIntent').value==='fixed',radius:+$('boundaryBrush').value/100,points:[p]};boundaryStrokes.push(boundaryDrawing);$('boundarySourceCanvas').setPointerCapture(e.pointerId);boundaryDrawSource();});
$('boundarySourceCanvas').addEventListener('pointermove',e=>{if(!boundaryDrawing)return;const p=boundaryPoint(e);if(!p)return;const last=boundaryDrawing.points.at(-1),count=Math.ceil(Math.hypot(p.x-last.x,p.y-last.y)/(boundaryDrawing.radius*.5));for(let k=1;k<=count;k++)boundaryDrawing.points.push({x:last.x+(p.x-last.x)*k/count,y:last.y+(p.y-last.y)*k/count});boundaryDrawSource();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('boundarySourceCanvas').addEventListener(event,()=>{if(boundaryDrawing){boundaryDrawing=null;boundaryLastSettings=boundarySnapshot();boundaryUpdate();}});
$('boundaryDiff').onchange=boundaryDrawComparison;
$('boundarySave').onclick=()=>{if(!boundaryResult)return;const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(core.rgba(boundaryResult.adaptive,boundaryResult.palette),w,h),0,0);c.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=currentName+'-boundary-'+w+'x'+h+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);},'image/png');};
boundaryLastSettings=boundarySnapshot();
