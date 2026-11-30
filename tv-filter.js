'use strict';
const tvControls=document.createElement('div');
tvControls.className='tv-controls';
tvControls.innerHTML=`<label class="check"><input id="tvFilter" type="checkbox">完成品にテレビ風の走査線</label><label for="tvStrength">濃さ <output id="tvStrengthValue">25%</output></label><input id="tvStrength" type="range" min="5" max="60" value="25" step="5" disabled><small>点滅しない表示用フィルタです。動画の最後の完成表示にも反映します。原寸PNGには入りません。</small>`;
document.querySelector('.toolbar').after(tvControls);
function tvUpdate(){
 const enabled=document.getElementById('tvFilter').checked,amount=+document.getElementById('tvStrength').value;
 document.getElementById('tvStrength').disabled=!enabled;
 document.getElementById('tvStrengthValue').textContent=amount+'%';
 const cards=[...document.querySelectorAll('#cards .card')].filter(card=>!card.hidden),last=cards.at(-1);
 for(const card of document.querySelectorAll('#cards .card')){const stage=card.querySelector('.stage');stage.classList.toggle('tv-screen',enabled&&card===last);stage.style.setProperty('--tv-opacity',amount/100);}
 const finish=document.getElementById('boundaryAfter')?.parentElement;if(finish){finish.classList.toggle('tv-screen',enabled&&!!boundaryResult);finish.style.setProperty('--tv-opacity',amount/100);}
 if(typeof replaySceneFrame==='function')replaySceneFrame();
}
document.getElementById('tvFilter').onchange=tvUpdate;
document.getElementById('tvStrength').oninput=tvUpdate;
function tvDrawFinish(g,rect){
 if(!document.getElementById('tvFilter').checked)return;
 g.save();g.beginPath();g.rect(rect.x,rect.y,rect.w,rect.h);g.clip();
 g.fillStyle=`rgba(0,0,0,${+document.getElementById('tvStrength').value/100})`;
 for(let y=rect.y+2;y<rect.y+rect.h;y+=4)g.fillRect(rect.x,y,rect.w,1);
 g.restore();
}
