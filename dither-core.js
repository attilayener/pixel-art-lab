(function(root){
'use strict';
const ranks=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
// Editable knowledge parameters. These are prototype heuristics, not historical artist settings.
const rules=Object.freeze({edgeThreshold:.008,minimumGain:1e-6});
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const dist=(a,b)=>.2126*(a[0]-b[0])**2+.7152*(a[1]-b[1])**2+.0722*(a[2]-b[2])**2;
function layout(sw,sh,w,h){const s=Math.min(w/sw,h/sh),cw=Math.max(1,Math.round(sw*s)),ch=Math.max(1,Math.round(sh*s));return {x:Math.floor((w-cw)/2),y:Math.floor((h-ch)/2),w:cw,h:ch};}
function convert(rgba,w,h,pal,options={}){
 const palette=Array.from(new Map(pal.map(c=>{const p=c.map(v=>Math.round(v/17)*17);return [p.join(),p];})).values()),p=palette.map(c=>c.map(v=>lin(v/255))),n=w*h;
 const rgb=new Float32Array(n*3),base=new Int16Array(n).fill(-1),ordered=new Int16Array(n).fill(-1),adaptive=new Int16Array(n).fill(-1),edge=new Float32Array(n),trace=[];
 for(let i=0;i<n;i++){if(rgba[i*4+3]<128)continue;const c=[lin(rgba[i*4]/255),lin(rgba[i*4+1]/255),lin(rgba[i*4+2]/255)];rgb.set(c,i*3);let best=Infinity;for(let k=0;k<p.length;k++){const d=dist(c,p[k]);if(d<best){best=d;base[i]=k;}}}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(base[i]<0)continue;let e=0;for(const j of [x?i-1:i,x<w-1?i+1:i,y?i-w:i,y<h-1?i+w:i]){if(base[j]<0){e=1;break;}e=Math.max(e,dist(rgb.subarray(i*3,i*3+3),rgb.subarray(j*3,j*3+3)));}edge[i]=e;}
 const strength=options.strength??1,pattern=options.pattern||'bayer',protectedMask=options.mask;
 // One pair per 4×4 cell: stable phase and a coherent color ramp, rather than random per-pixel pairs.
 for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){let c=[0,0,0],count=0;for(let dy=0;dy<4&&y+dy<h;dy++)for(let dx=0;dx<4&&x+dx<w;dx++){const i=(y+dy)*w+x+dx;if(base[i]<0)continue;count++;for(let k=0;k<3;k++)c[k]+=rgb[i*3+k];}if(!count)continue;c=c.map(v=>v/count);
  let pair=[0,0],best=Infinity;for(let a=0;a<p.length;a++)for(let b=a;b<p.length;b++){let dot=0,len=0;for(let k=0;k<3;k++){const d=p[b][k]-p[a][k];dot+=(c[k]-p[a][k])*d;len+=d*d;}const t=len?Math.max(0,Math.min(1,Math.round(dot/len*16)/16)):0,m=p[a].map((v,k)=>v+(p[b][k]-v)*t),score=dist(c,m)+dist(p[a],p[b])*.008*t*(1-t);if(score<best){best=score;pair=[a,b];}}
  const [a,b]=pair,d=p[b].map((v,k)=>v-p[a][k]),len=d.reduce((s,v)=>s+v*v,0),grain=dist(p[a],p[b]);
  for(let dy=0;dy<4&&y+dy<h;dy++)for(let dx=0;dx<4&&x+dx<w;dx++){const i=(y+dy)*w+x+dx;if(base[i]<0)continue;const target=rgb.subarray(i*3,i*3+3),t=len?Math.max(0,Math.min(1,d.reduce((s,v,k)=>s+(target[k]-p[a][k])*v,0)/len)):0,rank=pattern==='lines'?((dy*4+dx*5)%16):ranks[dy*4+dx],v=t>(rank+.5)/16?b:a;ordered[i]=protectedMask?.[i]?base[i]:v;
   const mix=p[a].map((v,k)=>v+d[k]*t),gain=dist(target,p[base[i]])-dist(target,mix),penalty=grain*.012/strength*t*(1-t);
   adaptive[i]=!protectedMask?.[i]&&edge[i]<rules.edgeThreshold&&gain>penalty+rules.minimumGain?v:base[i];
  }
 }
 // Score actual 16×16 candidates, including average tone, grain and high-contrast edge damage.
 const score=(labels,ids)=>{let a=[0,0,0],b=[0,0,0],detail=0,grain=0;for(const i of ids){for(let k=0;k<3;k++){a[k]+=rgb[i*3+k]/ids.length;b[k]+=p[labels[i]][k]/ids.length;}const err=dist(rgb.subarray(i*3,i*3+3),p[labels[i]]);detail+=err*(edge[i]>.008?2:.015)/ids.length;if(i%w&&labels[i-1]>=0)grain+=dist(p[labels[i]],p[labels[i-1]])*.004/strength/ids.length;}return dist(a,b)+detail+grain;};
 let accepted=0,rejected=0;
 for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){const ids=[];for(let dy=0;dy<16&&y+dy<h;dy++)for(let dx=0;dx<16&&x+dx<w;dx++){const i=(y+dy)*w+x+dx;if(base[i]>=0&&!protectedMask?.[i])ids.push(i);}if(!ids.length)continue;
  const before=ids.map(i=>base[i]),to=ids.map(i=>adaptive[i]),s0=score(base,ids),s1=score(adaptive,ids),changed=to.some((v,j)=>v!==before[j]),adopt=changed&&s1<s0;
  if(changed){if(adopt)accepted++;else rejected++;trace.push({indices:ids,before,to,accepted:adopt,scoreBefore:s0,scoreAfter:s1,x,y});}
  if(!adopt)for(const i of ids)adaptive[i]=base[i];
 }
 const selected=new Set();for(const group of [trace.filter(d=>d.accepted),trace.filter(d=>!d.accepted)])for(let j=0;j<Math.min(15,group.length);j++)selected.add(group[Math.floor(j*group.length/Math.min(15,group.length))]);for(const d of trace){if(selected.size>=30)break;selected.add(d);}const sampled=[...selected].sort((a,b)=>Math.hypot(a.x-w/2,a.y-h/2)-Math.hypot(b.x-w/2,b.y-h/2));
 return {base,ordered,adaptive,palette,trace:sampled,accepted,rejected};
}
function replay(data,w,h){const events=[],current=new Int16Array(w*h).fill(-1);function patch(ids,to,kind,text,extra={}){const pixels=ids.map((i,j)=>[i,current[i],to[j]]);for(const [i,,v]of pixels)current[i]=v;events.push({pixels,kind,stage:'階調と輪郭を比較',text,at:ids[0]||0,...extra});}
 if(data.parts){for(const role of [0,2,1,3]){const all=[];for(let i=0;i<w*h;i++)if(data.parts[i]===role&&data.base[i]>=0)all.push(i);for(let j=0;j<all.length;j+=4096){const ids=all.slice(j,j+4096);patch(ids,ids.map(i=>data.base[i]),'paint',['背景・服','肌','髪','瞳'][role]+'の配色を置く');}}}else for(let y=0;y<h;y+=24){const ids=Array.from({length:Math.min(24,h-y)*w},(_,j)=>y*w+j);patch(ids,ids.map(i=>data.base[i]),'paint','大きな色面を置く');}
 for(const d of data.trace){const extra={scoreBefore:d.scoreBefore,scoreAfter:d.scoreAfter,scoreLabel:'面の色差・粒・輪郭の誤差',focus:{x0:d.x,y0:d.y,x1:Math.min(w,d.x+16),y1:Math.min(h,d.y+16),name:d.label||'ディザの候補'}};patch(d.indices,d.to,'trial',d.candidateLabel||'16×16の領域でディザ候補を試す',extra);if(d.accepted)events.push({pixels:[],kind:'accept',stage:'階調を採用',text:'採用：'+(d.reason||'面の色と輪郭の総合誤差が減った'),at:d.indices[0],...extra});else patch(d.indices,d.before,'reject','戻す：'+(d.reason||'粒や輪郭への影響が改善を上回った'),extra);}
 for(let y=0;y<h;y+=24){const ids=[];for(let i=y*w;i<Math.min(h,y+24)*w;i++)if(current[i]!==data.adaptive[i])ids.push(i);if(ids.length)patch(ids,ids.map(i=>data.adaptive[i]),'paint','同じ評価規則で残りの領域を仕上げる');}
 events.push({pixels:[],kind:'finish',stage:'完成',text:'全体の階調と輪郭を確認する',at:0,holdMs:1800});return {events,final:current,summary:{accepted:data.accepted,rejected:data.rejected,shownReject:data.trace.filter(d=>!d.accepted).length,painted:w*h}};
}
const api={convert,layout,replay,ranks,rules};root.DitherCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
