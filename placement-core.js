(function(root){'use strict';
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const distance=(a,b)=>.2126*(a[0]-b[0])**2+.7152*(a[1]-b[1])**2+.0722*(a[2]-b[2])**2;
const weights=[.2126,.7152,.0722];
function rank(x,y){return DitherCore.ranks[(y%4)*4+x%4];}
function renderBit(x,y,t){return t>(rank(x,y)+.5)/16;}
function integral(values,w,h,channels){const stride=w+1,out=new Float64Array((w+1)*(h+1)*channels);for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<channels;c++){const i=((y+1)*stride+x+1)*channels+c;out[i]=values[(y*w+x)*channels+c]+out[i-channels]+out[i-stride*channels]-out[i-(stride+1)*channels];}return out;}
function area(a,stride,c,x0,y0,x1,y1,k){return a[(y1*stride+x1)*c+k]-a[(y0*stride+x1)*c+k]-a[(y1*stride+x0)*c+k]+a[(y0*stride+x0)*c+k];}
function refine(rgba,palette,w,h,baseline,options={}){
 const n=w*h,p=palette.map(c=>c.map(v=>linear(v/255))),out=baseline.slice(),rgb=new Float32Array(n*4),edge=new Float32Array(n),blocked=new Uint8Array(n),band=new Int16Array(n).fill(32767),near=new Int16Array(n).fill(-1),pairA=new Int16Array(n).fill(-1),pairB=new Int16Array(n).fill(-1),tone=new Float32Array(n),history=[];
 const width=Math.max(0,Math.min(12,Number(options.width??8))),parts=options.parts||new Uint8Array(n),shades=options.shades||new Uint8Array(n),mask=options.mask||new Uint8Array(n),ramps=options.ramps;
 for(let i=0;i<n;i++){if(baseline[i]<0)continue;const c=[0,1,2].map(k=>linear(rgba[i*4+k]/255));rgb.set([...c,1],i*4);let best=Infinity;for(let j=0;j<p.length;j++){const d=distance(c,p[j]);if(d<best){best=d;near[i]=j;}}}
 const neighbors=i=>[i%w?i-1:i,i%w<w-1?i+1:i,i>=w?i-w:i,i<w*(h-1)?i+w:i];
 for(let i=0;i<n;i++){if(baseline[i]<0){blocked[i]=1;continue;}for(const j of neighbors(i))edge[i]=Math.max(edge[i],baseline[j]<0?1:distance(rgb.subarray(i*4,i*4+3),rgb.subarray(j*4,j*4+3)));if(mask[i]||shades[i]===2||parts[i]===3)blocked[i]=1;}
 // Keep a one-pixel safety ring around strong lines, alpha and explicit protection.
 const guards=blocked.slice();for(let i=0;i<n;i++)if(edge[i]>.008||mask[i]||baseline[i]<0){guards[i]=1;for(const j of neighbors(i))guards[j]=1;}blocked.set(guards);
 const sourceIntegral=integral(rgb,w,h,4),queue=new Int32Array(n);let head=0,tail=0;
 for(let i=0;i<n;i++)if(!blocked[i]&&neighbors(i).some(j=>near[j]!==near[i]&&!blocked[j]&&parts[j]===parts[i])){band[i]=0;queue[tail++]=i;}
 while(head<tail){const i=queue[head++];if(band[i]>=width)continue;for(const j of neighbors(i))if(!blocked[j]&&parts[j]===parts[i]&&band[j]>band[i]+1){band[j]=band[i]+1;queue[tail++]=j;}}
 // Color-pair selection is shared by source-color bins across the region, not restarted per edit tile.
 const cache=new Map();for(let i=0;i<n;i++){if(blocked[i]||band[i]>width||!width)continue;const key=parts[i]+':'+(rgba[i*4]>>3)+','+(rgba[i*4+1]>>3)+','+(rgba[i*4+2]>>3);let chosen=cache.get(key);
  if(!chosen){const c=rgb.subarray(i*4,i*4+3),allowed=ramps?.[parts[i]]?.length?ramps[parts[i]]:p.map((_,j)=>j),nearest=allowed.map(j=>({j,d:distance(c,p[j])})).sort((a,b)=>a.d-b.d).slice(0,5).map(v=>v.j);let best=Infinity;chosen=[near[i],near[i]];
   for(const a of nearest)for(const b of nearest){if(a>=b)continue;const delta=p[b].map((v,k)=>v-p[a][k]),len=delta.reduce((s,v,k)=>s+v*v*weights[k],0),t=len?Math.max(0,Math.min(1,delta.reduce((s,v,k)=>s+(c[k]-p[a][k])*v*weights[k],0)/len)):0,m=p[a].map((v,k)=>v+delta[k]*t),cost=distance(c,m)+distance(p[a],p[b])*.009*t*(1-t);if(cost<best){best=cost;chosen=[a,b];}}
   cache.set(key,chosen);
  }
  pairA[i]=chosen[0];pairB[i]=chosen[1];const delta=p[chosen[1]].map((v,k)=>v-p[chosen[0]][k]),len=delta.reduce((s,v,k)=>s+v*v*weights[k],0);tone[i]=len?Math.max(0,Math.min(1,delta.reduce((s,v,k)=>s+(rgb[i*4+k]-p[chosen[0]][k])*v*weights[k],0)/len)):0;
 }
 function score(rect){const x0=Math.max(0,rect.x-6),y0=Math.max(0,rect.y-6),x1=Math.min(w,rect.x+rect.w+6),y1=Math.min(h,rect.y+rect.h+6),cw=x1-x0,ch=y1-y0,values=new Float32Array(cw*ch*4);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*w+x,j=((y-y0)*cw+x-x0)*4;if(out[i]>=0)values.set([...p[out[i]],1],j);}const imageIntegral=integral(values,cw,ch,4);let toneError=0,count=0,seam=0,pixelError=0,pixels=0;
  for(let y=Math.max(3,rect.y-2);y<Math.min(h-3,rect.y+rect.h+2);y+=2)for(let x=Math.max(3,rect.x-2);x<Math.min(w-3,rect.x+rect.w+2);x+=2){const i=y*w+x;if(blocked[i])continue;for(const radius of [1,3]){const a=x-radius,b=y-radius,c=x+radius+1,d=y+radius+1,coverage=area(sourceIntegral,w+1,4,a,b,c,d,3),size=(radius*2+1)**2;if(coverage<size)continue;for(let k=0;k<3;k++){const expected=area(sourceIntegral,w+1,4,a,b,c,d,k)/size,actual=area(imageIntegral,cw+1,4,a-x0,b-y0,c-x0,d-y0,k)/size;toneError+=(expected-actual)**2*weights[k];}count++;}
   // Read across old 4/16-pixel processing boundaries; compare to the source rather than erasing intentional shadows.
   if(band[i]<=width&&(x%4===0||y%4===0)){for(const j of [i-1,i-w])if(!blocked[j]&&parts[j]===parts[i]){const actual=distance(p[out[i]],p[out[j]]),expected=distance(rgb.subarray(i*4,i*4+3),rgb.subarray(j*4,j*4+3));seam+=Math.max(0,actual-expected)*.0003;}}
  }
  for(let y=rect.y;y<Math.min(h,rect.y+rect.h);y++)for(let x=rect.x;x<Math.min(w,rect.x+rect.w);x++){const i=y*w+x;if(blocked[i])continue;pixelError+=distance(rgb.subarray(i*4,i*4+3),p[out[i]]);pixels++;}
  return toneError/Math.max(1,count)+pixelError/Math.max(1,pixels)*.012+seam/Math.max(1,count);
 }
 let accepted=0,rejected=0;
 function trial(rect,indices,to,kind,label){if(!indices.length)return false;const before=indices.map(i=>out[i]),s0=score(rect);indices.forEach((i,j)=>out[i]=to[j]);const s1=score(rect),adopt=s1<s0-1e-10;if(!adopt)indices.forEach((i,j)=>out[i]=before[j]);if(adopt)accepted++;else rejected++;history.push({indices,before,to,accepted:adopt,scoreBefore:s0,scoreAfter:s1,x:rect.x,y:rect.y,w:rect.w,h:rect.h,kind,label,candidateLabel:label,reason:adopt?'周囲も含む階調・継ぎ目の誤差が減った':'階調・継ぎ目への影響が改善を上回った'});return adopt;}
 const tiles=[];for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16)tiles.push({x,y,w:Math.min(16,w-x),h:Math.min(16,h-y)});tiles.sort((a,b)=>Math.hypot(a.x-w/2,a.y-h/2)-Math.hypot(b.x-w/2,b.y-h/2));
 for(const rect of tiles){const ids=[],to=[];for(let y=rect.y;y<rect.y+rect.h;y++)for(let x=rect.x;x<rect.x+rect.w;x++){const i=y*w+x;if(pairA[i]<0)continue;const next=renderBit(x,y,tone[i])?pairB[i]:pairA[i];if(next!==out[i]){ids.push(i);to.push(next);}}trial(rect,ids,to,'density','密度を共通の順位でつなぐ');}
 const density=out.slice();
 for(const rect of tiles){const ids=[],to=[];for(let y=rect.y;y<rect.y+rect.h;y++)for(let x=rect.x;x<rect.x+rect.w;x++){const i=y*w+x;if(pairA[i]<0)continue;let sum=tone[i],count=1;for(const j of neighbors(i))if(pairA[j]===pairA[i]&&pairB[j]===pairB[i]&&parts[j]===parts[i]&&pairA[j]>=0){sum+=tone[j];count++;}const t=tone[i]*.5+sum/count*.5,next=renderBit(x,y,t)?pairB[i]:pairA[i];if(next!==out[i]){ids.push(i);to.push(next);}}trial(rect,ids,to,'seam','境目の密度を編み直す');}
 const joined=out.slice(),budget=Math.floor(Math.max(0,Math.min(192,Number(options.polishBudget??64)))/2)*2;let used=0,tried=0;
 // Candidate swaps are localized to real transition regions and never alter their color counts.
 for(const rect of tiles){if(used>=budget||tried>=256)break;let perTile=0;for(let y=rect.y;y<rect.y+rect.h&&perTile<3&&used<budget&&tried<256;y++)for(let x=rect.x;x<rect.x+rect.w&&perTile<3&&used<budget&&tried<256;x++){const i=y*w+x;if(pairA[i]<0||band[i]>Math.min(width,3))continue;const j=x+2<rect.x+rect.w?i+2:i+1;if(j>=n||Math.floor(j/w)!==y||blocked[j]||pairA[j]<0||parts[i]!==parts[j]||out[i]===out[j])continue;const a=out[i],b=out[j];if((a!==pairA[i]&&a!==pairB[i])||(b!==pairA[i]&&b!==pairB[i]))continue;tried++;perTile++;if(trial(rect,[i,j],[b,a],'polish','近傍の2ドットを交換して整える'))used+=2;}}
 const counts={};for(const kind of ['density','seam','polish'])counts[kind]={accepted:history.filter(d=>d.kind===kind&&d.accepted).length,rejected:history.filter(d=>d.kind===kind&&!d.accepted).length};
 return {base:baseline,density,joined,adaptive:out,palette,parts,history,accepted,rejected,counts,polishPixels:used,eligible:pairA.reduce((s,v)=>s+(v>=0),0)};
}
function replay(data,w,h){const current=new Int16Array(w*h).fill(-1),events=[],pending=new Map(),selected=new Set();
 function patch(indices,to,kind,text,extra={}){const pixels=indices.map((i,j)=>[i,current[i],to[j]]);for(const [i,,v]of pixels)current[i]=v;events.push({pixels,kind,text,stage:data.replayTitle||'密度・継ぎ目・局所仕上げ',at:indices[0]||0,...extra});}
 for(const role of [0,2,1,3]){const all=[];for(let i=0;i<w*h;i++)if((data.parts?.[i]||0)===role&&data.base[i]>=0)all.push(i);for(let j=0;j<all.length;j+=8192){const ids=all.slice(j,j+8192);patch(ids,ids.map(i=>data.base[i]),'paint',data.baseText||'現在の仕上がりから配置を見直す');}}
 for(const kind of data.kinds||['density','seam','polish'])for(const adopted of [true,false]){const entries=data.history.map((d,i)=>({d,i})).filter(v=>v.d.kind===kind&&v.d.accepted===adopted);for(let j=0;j<Math.min(5,entries.length);j++)selected.add(entries[Math.floor(j*entries.length/Math.min(5,entries.length))].i);}
 function flush(){if(!pending.size)return;const ids=[...pending.keys()];patch(ids,ids.map(i=>pending.get(i)),'paint','他の領域で採用した配置を反映する');pending.clear();}
 data.history.forEach((d,k)=>{if(!selected.has(k)){if(d.accepted)d.indices.forEach((i,j)=>{if((pending.has(i)?pending.get(i):current[i])!==d.before[j])throw Error('Placement dependency mismatch');pending.set(i,d.to[j]);});return;}flush();d.indices.forEach((i,j)=>{if(current[i]!==d.before[j])throw Error('Placement replay mismatch');});const extra={scoreBefore:d.scoreBefore,scoreAfter:d.scoreAfter,scoreLabel:d.scoreLabel||'周辺を含む階調・継ぎ目の誤差',focus:{x0:d.x,y0:d.y,x1:d.x+d.w,y1:d.y+d.h,name:d.label}};patch(d.indices,d.to,'trial',d.candidateLabel,extra);if(d.accepted)events.push({pixels:[],kind:'accept',text:'採用：'+d.reason,stage:'配置を採用',at:d.indices[0],...extra});else patch(d.indices,d.before,'reject','戻す：'+d.reason,extra);});flush();
 if(current.some((v,i)=>v!==data.adaptive[i]))throw Error('Placement final mismatch');events.push({pixels:[],kind:'finish',stage:'完成',text:data.finalText||'全体の階調と形を見直す',at:0,holdMs:1800});return {events,final:current,summary:{accepted:data.accepted,rejected:data.rejected,shownReject:[...selected].filter(i=>!data.history[i].accepted).length,painted:w*h,shownTrials:selected.size}};
}
const api={refine,replay,rank,renderBit};root.PlacementCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
