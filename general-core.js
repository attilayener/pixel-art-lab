(function(root){'use strict';
const P=typeof module!=='undefined'?require('./core'):root.PixelCore;
const ns=(i,w,h,diag=false)=>{let x=i%w,y=Math.floor(i/w),r=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&(diag||Math.abs(dx)+Math.abs(dy)===1)&&x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)r.push((y+dy)*w+x+dx);return r;};
function reference(raw,rw,rh,w,h,mean){
 const cells=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,c=[...mean.slice(i*4,i*4+3)],samples=[];
  for(let sy=Math.floor(y*rh/h);sy<Math.ceil((y+1)*rh/h);sy++)for(let sx=Math.floor(x*rw/w);sx<Math.ceil((x+1)*rw/w);sx++){const q=(sy*rw+sx)*4;if(raw[q+3]>=128){const color=[raw[q],raw[q+1],raw[q+2]];samples.push({color,lab:P.lab(color)});}}
  samples.sort((a,b)=>a.lab[0]-b.lab[0]);const dark=samples[Math.floor(samples.length*.1)]||{color:c,lab:P.lab(c)},light=samples[Math.min(samples.length-1,Math.floor(samples.length*.9))]||dark,meanLab=P.lab(c),accent=light.lab[0]-meanLab[0]>meanLab[0]-dark.lab[0]?light:dark;
  cells.push({i,mean:c,lab:meanLab,dark:dark.color,darkLab:dark.lab,light:light.color,lightLab:light.lab,accent:accent.color,accentLab:accent.lab,opaque:mean[i*4+3]>=128,spread:light.lab[0]-dark.lab[0],edge:0,thin:false});
 }
 for(const c of cells){const around=ns(c.i,w,h).filter(i=>cells[i].opaque);c.edge=around.length?Math.min(1,Math.max(...around.map(i=>P.dist(c.lab,cells[i].lab)))/40):0;c.thin=c.opaque&&c.spread>18&&Math.abs(c.lab[0]-c.accentLab[0])>6&&around.some(i=>cells[i].spread>14&&P.dist(c.accentLab,cells[i].accentLab)<20);}
 return {cells,w,h};
}
function paletteInputs(ref,budget,roles=new Uint8Array(ref.cells.length)){
 const weights=Uint8Array.from(ref.cells,(c,i)=>c.opaque?Math.min(12,1+Math.round(c.edge*3)+(c.thin?2:0)+(roles[i]===2?5:roles[i]===1?4:0)):1),seeds=[];
 const ranked=ref.cells.filter(c=>c.opaque&&(c.spread>18||c.edge>.55||roles[c.i]===2)).sort((a,b)=>(b.spread/30+b.edge+(roles[b.i]===2?3:0))-(a.spread/30+a.edge+(roles[a.i]===2?3:0))||a.i-b.i);
 for(const c of ranked){const color=c.spread>18?c.accent:c.mean;if(seeds.every(s=>P.dist(P.lab(s.color),P.lab(color))>18))seeds.push({color,weight:30});if(seeds.length>=Math.max(1,Math.min(8,Math.floor(budget/4))))break;}
 return {weights,seeds};
}
function regions(ref){
 const {w,h,cells}=ref,part=new Uint8Array(w*h),names=['透明部分','左上の領域','上側の領域','右上の領域','左側の領域','中央の領域','右側の領域','左下の領域','下側の領域','右下の領域'],features=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(cells[y*w+x].opaque)part[y*w+x]=1+Math.min(2,Math.floor(y*3/h))*3+Math.min(2,Math.floor(x*3/w));
 for(let id=1;id<=9;id++){const gx=(id-1)%3,gy=Math.floor((id-1)/3);features.push({id,name:names[id],x0:Math.ceil(gx*w/3),x1:Math.ceil((gx+1)*w/3),y0:Math.ceil(gy*h/3),y1:Math.ceil((gy+1)*h/3)});}
 const priority=new Map(features.map(f=>[f.id,cells.reduce((s,c)=>s+(part[c.i]===f.id?c.edge+(c.thin?1:0):0),0)]));let order=[0],left=new Set(features.filter(f=>part.includes(f.id)).map(f=>f.id)),last=5;
 while(left.size){let best=[...left].sort((a,b)=>(priority.get(b)/(1+Math.hypot((b-1)%3-(last-1)%3,Math.floor((b-1)/3)-Math.floor((last-1)/3))*.25))-(priority.get(a)/(1+Math.hypot((a-1)%3-(last-1)%3,Math.floor((a-1)/3)-Math.floor((last-1)/3))*.25))||Math.abs(a-5)-Math.abs(b-5)||a-b)[0];order.push(best);left.delete(best);last=best;}
 return {active:true,part,names,features,order,generic:true};
}
function ringCount(a,i,color,w,h){let left=new Set(ns(i,w,h,true).filter(n=>a[n]===color)),count=0;while(left.size){count++;let q=[left.values().next().value];left.delete(q[0]);for(let j=0;j<q.length;j++)for(const n of ns(q[j],w,h,true))if(left.has(n)){left.delete(n);q.push(n);}}return count;}
function refine(base,palette,w,h,ref,mask,roles,strength=2,style='balanced',journal=[]){
 const out=base.slice(),labs=palette.map(P.lab),model=regions(ref),cfg={balanced:{smooth:.55,cap:19},flat:{smooth:1.1,cap:25},lines:{smooth:.3,cap:14},texture:{smooth:.17,cap:11}}[style]||{smooth:.55,cap:19};let tried=0,adopted=0,returned=0;
 const target=c=>(style==='lines'||roles[c.i]===2)&&c.thin?c.lab.map((v,k)=>v*.55+c.accentLab[k]*.45):c.lab;
 const fidelity=(i,v)=>{let c=ref.cells[i];return (P.dist(labs[v],target(c))/15)**2*(1+c.edge*2+(roles[i]===2?2:roles[i]===4?1:0))*(roles[i]===3?.65:1);};
 const pair=(i,n,a,b)=>{const edge=P.dist(ref.cells[i].lab,ref.cells[n].lab),role=roles[i]===4||roles[n]===4?.2:roles[i]===3||roles[n]===3?1.6:1;return Math.min(1.6,P.dist(labs[a],labs[b])/10)*Math.exp(-((edge/16)**2))*cfg.smooth*strength*.7*role;};
 function energy(ids){let total=0,edges=new Set();for(const i of ids){total+=fidelity(i,out[i]);for(const n of ns(i,w,h))if(out[n]>=0){const key=Math.min(i,n)*out.length+Math.max(i,n);if(!edges.has(key)){edges.add(key);total+=pair(i,n,out[i],out[n]);}}}return total;}
 function attempt(indices,to,stage,label){
  if(tried>=48+strength*48||indices.some(i=>mask[i]||base[i]<0))return;const before=indices.map(i=>out[i]);if(before.every((v,j)=>v===to[j]))return;
  const oldScore=energy(indices);let reason=null;
  for(let j=0;j<indices.length;j++){const i=indices[j],v=to[j],around=ns(i,w,h).filter(n=>out[n]>=0),c=ref.cells[i];
   const oldContrast=around.length?Math.min(...around.map(n=>P.dist(labs[out[i]],labs[out[n]]))):0,newContrast=around.length?Math.min(...around.map(n=>P.dist(labs[v],labs[out[n]]))):0;
   if((c.edge>.6||c.thin||roles[i]===2)&&oldContrast>16&&newContrast<8){reason='強い境界や小さなアクセントが薄くなる';break;}
   if(ringCount(out,i,out[i],w,h)>1||ringCount(out,i,v,w,h)>1){reason='線のつながりや細い隙間が変わる';break;}
  }
  indices.forEach((i,j)=>out[i]=to[j]);const score=energy(indices),accepted=!reason&&score<oldScore-1e-5;
  if(!reason&&!accepted)reason='元の色・境界と面のまとまりを合わせて改善できない';
  const id=model.part[indices[0]],focus=model.features.find(f=>f.id===id);
  journal.push({stage,candidateId:'general-'+tried,candidateLabel:label,indices,before,to,accepted,reason:accepted?label+'：元の境界を参照しながら局所評価を改善':reason+'ため戻す',scoreBefore:oldScore,scoreAfter:score,scoreLabel:'参照の色・境界と色面の局所評価',focus,delta:0});tried++;
  if(accepted)adopted++;else{indices.forEach((i,j)=>out[i]=before[j]);returned++;}
 }
 if(strength){
  const groups=P.components(base,w,h).filter(ids=>ids.length<=2+strength*3&&!ids.some(i=>mask[i]||roles[i]===4));
  for(const region of model.order.filter(id=>id)){const candidates=groups.filter(ids=>model.part[ids[0]]===region).sort((a,b)=>a.length-b.length||a[0]-b[0]).slice(0,2+strength*2);
   for(const ids of candidates){const options=new Map();for(const i of ids)for(const n of ns(i,w,h))if(out[n]>=0&&out[n]!==out[i]&&P.dist(labs[out[n]],labs[out[i]])<cfg.cap)options.set(out[n],(options.get(out[n])||0)+1);for(const [v]of [...options].sort((a,b)=>b[1]-a[1]).slice(0,2))attempt(ids,ids.map(()=>v),'generic-surface','近い色の小さな面をまとめる案');}
  }
 }
 const surface=out.slice();
 if(strength)for(const region of model.order.filter(id=>id)){
  const candidates=ref.cells.filter(c=>c.opaque&&model.part[c.i]===region&&!mask[c.i]).sort((a,b)=>(fidelity(b.i,out[b.i])+(b.thin?2:0))-(fidelity(a.i,out[a.i])+(a.thin?2:0))||a.i-b.i).slice(0,2+strength*2);
  for(const c of candidates){const options=new Set(labs.map((p,j)=>({j,d:P.dist(p,target(c))})).sort((a,b)=>a.d-b.d).slice(0,2).map(q=>q.j));const counts=new Map();for(const n of ns(c.i,w,h))if(out[n]>=0)counts.set(out[n],(counts.get(out[n])||0)+1);for(const [v,n]of counts)if(n>=3&&P.dist(labs[v],labs[out[c.i]])<cfg.cap)options.add(v);for(const v of options)attempt([c.i],[v],'generic-detail',c.thin?'細い線の明暗を残す案':'色面の境目の形を整える案');}
 }
 return {labels:out,surface,model,report:{tried,adopted,returned,changed:out.reduce((s,v,i)=>s+(v!==base[i]),0),thinCells:ref.cells.filter(c=>c.thin).length}};
}
const api={reference,paletteInputs,regions,refine};if(typeof module!=='undefined')module.exports=api;root.GeneralCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
