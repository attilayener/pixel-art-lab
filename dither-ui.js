'use strict';
let ditherWorker=null,ditherSerial=0,ditherResult=null;
const ditherPanel=document.createElement('section');ditherPanel.className='general-controls';ditherPanel.innerHTML=`<h2>少色数とディザの研究室</h2><p>固定640×480／640×400を選ぶと有効になります。縦横比を保ち、余白は透明。共通の最大16色・RGB各4bitで比較します。</p><div class="general-options"><div><label for="ditherPattern">規則的な模様</label><select id="ditherPattern"><option value="bayer">4×4の網点</option><option value="lines">斜めの線模様</option></select></div><div><label for="ditherStrength">粒を許容する度合い</label><select id="ditherStrength"><option value="0.5">控えめ</option><option value="1" selected>標準</option><option value="2">階調を優先</option></select></div><button id="ditherPreset">640×480・16色を試す</button></div><p id="ditherReport" role="status"></p><details><summary>今回の判断ルールと参考資料</summary><p>4×4単位で混ぜる2色を選び、網点の密度で中間色を表現。輪郭や細い線、保護した箇所にはディザを控えます。さらに16×16単位で、平均色の誤差・粒の強さ・輪郭への影響を比較し、改善しない案を戻します。肌や金属などの意味を自動認識する処理ではありません。</p><p>制作映像は最大30領域の実際の候補比較を抜粋し、残りはまとめて仕上げます。人の手打ち記録ではありません。既存の形整理・人物補正とは別の高解像度処理です。</p><a href="https://github.com/ishiki-emo/pixel-art-lab/blob/main/docs/knowledge/pc98-dithering.md" target="_blank" rel="noopener">技法・実装ルール・限界・出典を読む</a></details>`;
generalControls.after(ditherPanel);
$('studySample').add(new Option('階調・曲面・細線のディザ検証','dither'));
const galgameLink=document.createElement('a');galgameLink.href='https://github.com/ishiki-emo/pixel-art-lab/blob/main/docs/knowledge/galgame-rendering.md';galgameLink.textContent='日本のギャルゲーCG：追加調査と次の設計案';galgameLink.target='_blank';galgameLink.rel='noopener';ditherPanel.querySelector('details').appendChild(document.createElement('br'));ditherPanel.querySelector('details').appendChild(galgameLink);
for(const value of ['640x480','640x400'])$('size').add(new Option(value.replace('x',' × ')+' 固定',value));
$('size').closest('.field').querySelector('label').textContent='出力サイズ';$('size').closest('.field').querySelector('small').textContent='数値は長辺。固定モードは縦横比を保って透明余白を追加します。';
$('zoom').add(new Option('0.5倍（全体）','0.5'),0);
for(const id of ['ditherPattern','ditherStrength'])$(id).onchange=()=>{if(ditherActive())rebuild();};
$('ditherPreset').onclick=()=>{$('size').value='640x480';$('colors').value='16';$('zoom').value='0.5';rebuild();};
function ditherActive(){return $('size').value.includes('x');}
function ditherCancel(){++ditherSerial;ditherWorker?.terminate();ditherWorker=null;}
function ditherModeUI(active){
 document.body.classList.toggle('dither-mode',active);
 for(const el of [regionPanel,characterPanel,hairPanel])if(active)el.hidden=true;
 for(const id of ['processingMode','generalStyle','generalStrength','cluster','contour','detail'])$(id).disabled=active;
 for(let k=0;k<3;k++){const card=$('canvas'+k).closest('.card');card.querySelector('h3').textContent=active?(placementEnabled()?['現在の仕上がり','密度・模様の境目を整理','少数ドットの仕上げも追加']:galgameEnabled()?['現在のディザ（従来配色）','肌・髪・瞳へ色数を配分','素材・柔らかい陰・硬い影も整理']:['減色のみ・ディザなし','規則的ディザ・輪郭保護なし','輪郭・色面を評価したディザ'])[k]:stages[k][1];card.querySelector('.badge').textContent=active&&placementEnabled()?['CURRENT','DENSITY / SEAM','POLISH'][k]:active&&galgameEnabled()?['CURRENT','PALETTE','SHADING'][k]:stages[k][0];}
 if(!active){regionPanel.hidden=false;generalApplyMode();$('palette').closest('.sep').querySelector('.label').textContent='共通パレット';$('palette').closest('.sep').querySelector('small').textContent='同じパレット・サイズで比較します。';galgameReport(null);placementReport(null);}galgameDraw();if($('galgameComparisonHelp'))$('galgameComparisonHelp').textContent=active&&placementEnabled()?'この配色・陰影の仕上がりを、配置整理の比較元に使います。配置整理をオフにすると、配色と陰影の3段階比較へ戻ります。':'左から「現在の結果」「色数配分だけ変更」「素材・陰影も整理」。左と右はパレットが異なります。動画は配色後から始まり、塗り方の候補と取り消しを抜粋します。';
}
function ditherRun(){
 ditherCancel();const serial=ditherSerial;ditherModeUI(true);generalReference=null;results=[];replayStop();if(replayRecording)replayCancelVideo('条件が変わったため録画を中止しました。');
 const dims=$('size').value.split('x').map(Number),oldW=w,oldH=h;[w,h]=dims;if(oldW<640)$('zoom').value='0.5';if(oldW!==w||oldH!==h||mask.length!==w*h)mask=new Uint8Array(w*h);
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true}),rect=DitherCore.layout(source.width,source.height,w,h);g.imageSmoothingEnabled=$('method').value!=='nearest';g.imageSmoothingQuality='high';g.drawImage(source,rect.x,rect.y,rect.w,rect.h);const pixels=g.getImageData(0,0,w,h).data;
 const sample=document.createElement('canvas');sample.width=160;sample.height=Math.round(160*h/w);sample.getContext('2d').drawImage(c,0,0,sample.width,sample.height);const training=sample.getContext('2d').getImageData(0,0,sample.width,sample.height).data;
 status('高解像度の色とディザを別スレッドで評価しています…');$('ditherReport').textContent='処理中…';for(let i=0;i<5;i++)$('save'+i).disabled=true;
 const url=URL.createObjectURL(new Blob([DITHER_WORKER_SOURCE],{type:'text/javascript'}));ditherWorker=new Worker(url);URL.revokeObjectURL(url);
 ditherWorker.onerror=e=>{if(serial!==ditherSerial)return;status('ディザ処理に失敗しました。条件を変えて試してください。',true);console.error(e);ditherCancel();};
 ditherWorker.onmessage=e=>{if(serial!==ditherSerial)return;const data=e.data;if(data.error){status(data.error,true);ditherCancel();return;}ditherResult=data;const gg=data.galgame;base=gg?gg.base:data.base;palette=gg?gg.palette:data.palette;stagePalettes=gg?[data.palette,palette,palette,palette,palette]:null;results=gg?[data.adaptive,gg.base,gg.adaptive,gg.adaptive,gg.adaptive]:[base,data.ordered,data.adaptive,data.adaptive,data.adaptive];galgameReport(gg);const placed=data.placement;if(placed){base=placed.base;palette=placed.palette;stagePalettes=[palette,palette,palette,palette,palette];results=[base,placed.joined,placed.adaptive,placed.adaptive,placed.adaptive];}placementReport(placed);
  if(placed&&gg)$('galgameReport').textContent=gg.allocation.report.map(r=>`${r.name}：予約${r.requested}色 → ${r.actual}色`).join('、')+'。この配色・陰影の仕上がりを比較元に使用しています。動画は配置整理の履歴です。';
  $('palette').innerHTML=palette.map(p=>`<span class="swatch" title="RGB ${p}" style="background:rgb(${p})"></span>`).join('');
  for(let i=0;i<5;i++){const changed=results[i].reduce((n,v,j)=>n+(stagePalettes?pixelDifferent(i,0,j):v!==base[j]),0);$('metrics'+i).textContent=`${w}×${h} px / ${(stagePalettes?.[i]||palette).length}色以下 / 変更 ${changed.toLocaleString()} px`;$('save'+i).disabled=false;}
  for(let k=3;k<5;k++)$('canvas'+k).closest('.card').hidden=true;$('canvas2').parentElement.appendChild($('overlay'));
  $('ditherReport').textContent=placed?`現在の仕上がりと配置整理を、共通の${palette.length}色で比較。動画は密度・継ぎ目・画素交換の実判定を抜粋します。`:gg?`左は従来配色、中央・右は部位へ配分した共通${palette.length}色。RGB各4bit。動画は配色後の塗り方の比較です。`:`16×16領域の比較：採用 ${data.accepted}件 / 戻す ${data.rejected}件。制作映像は ${data.trace.length}領域の判定を抜粋。共通の${palette.length}色、RGB各4bit。`;
  $('palette').closest('.sep').querySelector('.label').textContent=placed?'共通パレット（配置比較）':gg?'配色後のパレット（中央・右）':'共通パレット';$('palette').closest('.sep').querySelector('small').textContent=placed?'3案は同じパレット・サイズです。':gg?'左の従来配色は別パレットです。':'同じパレット・サイズで比較します。';
  render();replaySet(base,palette,w,h,[],currentName,null,placed?PlacementCore.replay(placed,w,h):DitherCore.replay(data.galgame||data,w,h));status(`${w} × ${h} / PC-98風の少色数・ディザ処理が完了（職人の判断を近似する試作）`);ditherWorker.terminate();ditherWorker=null;
 };
 ditherWorker.postMessage({pixels,training,tw:sample.width,th:sample.height,w,h,colors:Math.min(16,+$('colors').value),placement:placementEnabled()?{width:+$('placementWidth').value,polishBudget:+$('placementBudget').value}:null,galgame:galgameEnabled()?{...(()=>{const maps=galgameMaps(rect,w,h);return {parts:maps.parts,shades:maps.shades};})(),budgets:[+$('galSkin').value,+$('galHair').value,+$('galEyes').value]}:null,options:{strength:+$('ditherStrength').value,pattern:$('ditherPattern').value,mask}});
}
