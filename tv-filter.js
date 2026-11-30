'use strict';
const tvControls=document.createElement('div');
tvControls.className='tv-controls';
tvControls.innerHTML=`<label class="check"><input id="tvFilter" type="checkbox">完成品にテレビ風の走査線</label><label for="tvStrength">濃さ <output id="tvStrengthValue">25%</output></label><input id="tvStrength" type="range" min="5" max="60" value="25" step="5" disabled><label for="qaPar">表示PAR <select id="qaPar"><option value="square">1:1 正方形</option><option value="sfc">8:7 SFC横長</option><option value="cps">7:9 CPS縦長</option></select></label><label class="check"><input id="tvNtsc" type="checkbox">NTSC横滲み</label><label class="check"><input id="tvBloom" type="checkbox">発光膨張</label><label for="qaView">視認性QA <select id="qaView"><option value="normal">通常表示</option><option value="grayscale">グレースケール（明度差）</option><option value="silhouette">単色シルエット</option></select></label><label for="qaBg">検証背景 <select id="qaBg"><option value="checker">市松（標準）</option><option value="dark">暗背景</option><option value="mid">中間背景</option><option value="light">明背景</option></select></label><label for="qaDiag">診断表示 <select id="qaDiag"><option value="off">オフ</option><option value="orphans">孤立ドット候補</option><option value="doubles">L字二重線候補</option><option value="tileOverflow">8×8タイル15色超</option></select></label><div id="qaSummary" class="qa-summary" aria-live="polite"></div><small>表示・診断専用のプレビューです。原寸PNGの画素は変えません。診断は自動修正せず確認候補として表示します。</small>`;
document.querySelector('.toolbar').after(tvControls);

function tvLastVisibleIndex(){
 const cards=[...document.querySelectorAll('#cards .card')];
 let last=-1;
 cards.forEach((card,i)=>{if(!card.hidden)last=i;});
 return last;
}

function tvApplyDisplay(reRenderBase=false){
 const enabled=document.getElementById('tvFilter').checked,amount=+document.getElementById('tvStrength').value;
 const parKey=document.getElementById('qaPar').value,par=PixelQA.parPresets[parKey]||PixelQA.parPresets.square;
 const ntsc=document.getElementById('tvNtsc').checked,bloom=document.getElementById('tvBloom').checked;
 const qaView=document.getElementById('qaView').value,bgKey=document.getElementById('qaBg').value;
 const diagMode=document.getElementById('qaDiag').value;
 document.getElementById('tvStrength').disabled=!enabled;
 document.getElementById('tvStrengthValue').textContent=amount+'%';

 const cards=[...document.querySelectorAll('#cards .card')];
 const lastIdx=tvLastVisibleIndex();
 const lastCard=lastIdx>=0?cards[lastIdx]:null;
 for(const card of cards){
  const stage=card.querySelector('.stage');
  stage.classList.toggle('tv-screen',enabled&&card===lastCard);
  stage.style.setProperty('--tv-opacity',amount/100);
 }
 const finish=document.getElementById('boundaryAfter')?.parentElement;
 if(finish){
  finish.classList.toggle('tv-screen',enabled&&!!boundaryResult);
  finish.style.setProperty('--tv-opacity',amount/100);
 }

 // Apply verification background (display-only)
 const bg=PixelQA.bgPresets[bgKey]||PixelQA.bgPresets.checker;
 for(const vp of document.querySelectorAll('.viewport,.boundary-preview')){
  if(bg.css){vp.style.backgroundImage='none';vp.style.backgroundColor=bg.css;}
  else{vp.style.backgroundImage='';vp.style.backgroundColor='';}
 }

 // Apply PAR width scaling and pixel-level display/QA filters without mutating results[]
 if(typeof results!=='undefined'&&results.length&&typeof w==='number'&&w>0&&typeof h==='number'&&h>0){
  const z=+(document.getElementById('zoom')?.value||1);
  const dispW=Math.max(1,Math.round(w*z*par.scaleX)),dispH=h*z;
  const needPixelPass=ntsc||bloom||qaView!=='normal'||diagMode!=='off'||reRenderBase;
  const diffOn=!!document.getElementById('diff')?.checked;
  let lastDiag=null;
  if(lastIdx>=0&&results[lastIdx]){
   lastDiag=PixelQA.diagnose(results[lastIdx],(typeof stagePalettes!=='undefined'&&stagePalettes?.[lastIdx])||palette,w,h);
  }
  for(let k=0;k<cards.length;k++){
   const c=document.getElementById('canvas'+k);if(!c)continue;
   c.style.width=dispW+'px';c.style.height=dispH+'px';
   const gr=document.getElementById('grid'+k);
   if(gr)gr.style.backgroundSize=(z*par.scaleX).toFixed(3)+'px '+z+'px';
   if(k===4){
    const ov=document.getElementById('overlay');
    if(ov){ov.style.width=dispW+'px';ov.style.height=dispH+'px';}
   }
   if(needPixelPass&&results[k]){
    const pal=(typeof stagePalettes!=='undefined'&&stagePalettes?.[k])||palette;
    let data=PixelCore.rgba(results[k],pal);
    if(diffOn&&k>0){
     for(let i=0;i<base.length;i++){
      const changed=(typeof stagePalettes!=='undefined'&&stagePalettes)?pixelDifferent(k,k===2?1:k>=3?k-1:0,i):results[k][i]!==results[k>=3?k-1:0][i];
      if(changed)data.set([255,91,157,255],i*4);
     }
    }
    if(k===lastIdx&&(ntsc||bloom))data=PixelQA.applyCrtEffects(data,w,h,{ntsc,bloom});
    if(qaView!=='normal')data=PixelQA.renderQaView(data,w,h,qaView);
    if(k===lastIdx&&diagMode!=='off'&&lastDiag)data=PixelQA.overlayHeatmap(data,w,h,lastDiag,diagMode);
    c.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
   }
  }
  const sumEl=document.getElementById('qaSummary');
  if(sumEl&&lastDiag){
   const reusePct=Math.round(lastDiag.reuseRate*100);
   sumEl.textContent=`完成品診断（参考）：孤立ドット候補 ${lastDiag.orphanCount}px ／ L字二重線候補 ${lastDiag.doubleCount}px ／ 8×8タイル ${lastDiag.uniqueTiles}/${lastDiag.totalTiles}（反転込重複 ${reusePct}%・15色超 ${lastDiag.overflowTiles}） ／ 明度幅 ${lastDiag.lumaRange}（${lastDiag.lumaMin}–${lastDiag.lumaMax}）`;
  }
 }
 if(typeof replaySceneFrame==='function')replaySceneFrame();
}

function tvUpdate(){tvApplyDisplay(false);}
document.getElementById('tvFilter').onchange=()=>tvApplyDisplay(false);
document.getElementById('tvStrength').oninput=()=>tvApplyDisplay(false);
for(const id of ['qaPar','tvNtsc','tvBloom','qaView','qaBg','qaDiag']){
 document.getElementById(id).onchange=()=>tvApplyDisplay(true);
}

function tvDrawFinish(g,rect){
 if(!document.getElementById('tvFilter').checked)return;
 g.save();g.beginPath();g.rect(rect.x,rect.y,rect.w,rect.h);g.clip();
 g.fillStyle=`rgba(0,0,0,${+document.getElementById('tvStrength').value/100})`;
 for(let y=rect.y+2;y<rect.y+rect.h;y+=4)g.fillRect(rect.x,y,rect.w,1);
 g.restore();
}
