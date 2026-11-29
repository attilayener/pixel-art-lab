'use strict';
let relationModel=null,relationDecisions=[];
const relationControls=document.createElement('div');relationControls.className='relation-controls';
relationControls.innerHTML=`<label class="check"><input type="checkbox" id="relationEnable" checked>目・口の関係を守る候補も比較する</label><label class="check"><input type="checkbox" id="relationGlasses" checked>このキャラは眼鏡をかけている</label><p class="replay-note">指定した位置と元絵の明暗を手がかりに、目の境界・明るい隙間・口の位置を比較します。眼鏡がない絵では眼鏡の指定を外してください。表情の意味や本人らしさの最終判断は、並べて確認できます。</p><div id="relationReports" class="relation-reports" role="status"></div><details><summary>試した候補と、採用・戻しの理由</summary><p class="replay-note">候補を選ぶと、制作リプレイの比較場面に移動します。関係の補正で試した候補はすべて収録します。</p><ol id="relationDecisions"></ol></details>`;
$('characterReports').after(relationControls);
$('relationEnable').onchange=process;$('relationGlasses').onchange=process;
function relationPrepare(sample){$('relationGlasses').checked=sample;relationModel=null;relationDecisions=[];}
function relationBuild(w,h){if(!generalIsPerson()||!source||!characterConfirmed||!characterCurrentModel?.active||!$('characterEnable').checked||!$('relationEnable').checked)return {active:false,features:[]};const c=document.createElement('canvas');c.width=w*4;c.height=h*4;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(source,0,0,c.width,c.height);return FeatureRelations.model(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,w,h,characterPoints,true,$('relationGlasses').checked);}
function relationReport(report,journal){
 relationDecisions=journal.filter(d=>d.stage==='relation');
 const active=relationModel?.active;let el=$('relationReports');el.replaceChildren();
 if(!active){el.textContent=$('relationEnable').checked?'目・口の位置を確認すると比較できます。小さい画像や明暗差が足りない領域は補正を見送ります。':'関係の補正はオフ。目・口の比較結果は、これまでの仕上がりと同じです。';}
 for(const r of report){const d=document.createElement('div');d.textContent=`${r.name}：候補 ${r.tried}件 / 採用 ${r.adopted}件 / 戻す ${r.returned}件。明暗・位置の誤差 ${r.before.score.toFixed(3)} → ${r.after.score.toFixed(3)}`;if(r.gapCells)d.textContent+=` / 明るい隙間を塞ぐ画素 ${r.before.closed} → ${r.after.closed}`;el.appendChild(d);}
 $('relationDecisions').replaceChildren(...relationDecisions.map(d=>{const li=document.createElement('li'),b=document.createElement('button'),p=document.createElement('p');b.textContent=(d.accepted?'採用：':'戻す：')+d.candidateLabel;b.onclick=()=>{const index=replayData?.events.findIndex(e=>e.candidateId===d.candidateId&&e.kind==='trial');if(index>=0){replaySeek(index+1);$('replayScene').scrollIntoView({behavior:'smooth',block:'center'});}};p.textContent=d.reason;li.append(b,p);return li;}));
}
