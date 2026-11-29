(function(root){'use strict';
const P=typeof module!=='undefined'?require('./core.js'):root.PixelCore;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function model(raw,rw,rh,w,h,points,enabled=true,glasses=false){
 const features=[];if(!enabled||!points||points.length<3)return {active:false,features};
 const d=Math.hypot((points[1].x-points[0].x)*w,(points[1].y-points[0].y)*h);
 if(d<4||points[2].y<=Math.min(points[0].y,points[1].y))return {active:false,features};
 for(let k=0;k<3;k++){
  const p=points[k],mouth=k===2,rx=d*(mouth?.44:.45),ry=d*(mouth?.22:.39);
  const x0=Math.max(0,Math.floor(p.x*w-rx)),x1=Math.min(w,Math.ceil(p.x*w+rx)),y0=Math.max(0,Math.floor(p.y*h-ry)),y1=Math.min(h,Math.ceil(p.y*h+ry));
  let cells=[],samples=[];
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   let colors=[];for(let sy=Math.floor(y*rh/h);sy<Math.ceil((y+1)*rh/h);sy++)for(let sx=Math.floor(x*rw/w);sx<Math.ceil((x+1)*rw/w);sx++){
    const q=(sy*rw+sx)*4;if(raw[q+3]>=128){let c=[raw[q],raw[q+1],raw[q+2]];colors.push(c);samples.push(P.lab(c)[0]);}
   }
   if(colors.length)cells.push({i:y*w+x,x,y,colors,mean:[0,1,2].map(j=>colors.reduce((s,c)=>s+c[j],0)/colors.length)});
  }
  if(samples.length<12)continue;samples.sort((a,b)=>a-b);
  const light=samples[Math.floor(samples.length*.85)],dark=samples[Math.floor(samples.length*(mouth?.035:.12))],range=light-dark;if(range<14)continue;
  const signal=c=>clamp((light-P.lab(c)[0])/Math.max(18,range));
  for(const c of cells){c.target=c.colors.reduce((s,r)=>s+signal(r),0)/c.colors.length;if(mouth&&c.target>.10)c.target=Math.max(.75,c.target);c.inner=((c.x+.5-p.x*w)/(d*.22))**2+((c.y+.5-p.y*h)/(d*.28))**2<1;delete c.colors;}
  const byIndex=new Map(cells.map(c=>[c.i,c]));
  for(const c of cells){const ns=[c.i-1,c.i+1,c.i-w,c.i+w].map(i=>byIndex.get(i)).filter(Boolean);c.gap=!mouth&&glasses&&c.target<.32&&ns.some(n=>n.target>.55)&&Math.abs(c.x+.5-p.x*w)<d*.39;c.essential=c.target>(mouth?.64:.78);c.weight=c.gap?4:c.essential?2.4:1;}
  features.push({id:k+4,name:mouth?'口元の配置':['左側の目','右側の目'][k]+(glasses?'と眼鏡':''),mouth,glasses:!mouth&&glasses,x0,x1,y0,y1,cells,signal});
 }
 return {active:features.length>0,features};
}
function measure(labels,palette,f){
 let error=0,weight=0,closed=0,lost=0,mass=0,cx=0,cy=0,targetMass=0,tx=0,ty=0;
 const columns=new Map();
 for(const c of f.cells){const v=labels[c.i]>=0?f.signal(palette[labels[c.i]]):0;error+=(v-c.target)**2*c.weight;weight+=c.weight;
  if(c.gap&&v>.55)closed++;if(c.essential&&v<.45)lost++;
  if(f.mouth||c.inner){mass+=v;cx+=v*c.x;cy+=v*c.y;targetMass+=c.target;tx+=c.target*c.x;ty+=c.target*c.y;}
  if(f.mouth){const col=columns.get(c.x)||{mass:0,y:0,target:0,ty:0};col.mass+=v;col.y+=v*c.y;col.target+=c.target;col.ty+=c.target*c.y;columns.set(c.x,col);}
 }
 const position=mass&&targetMass?Math.hypot((cx/mass-tx/targetMass)/(f.x1-f.x0),(cy/mass-ty/targetMass)/(f.y1-f.y0)):targetMass?.5:0;
 let cornerError=0,checked=0;for(const c of columns.values())if(c.target>.6){cornerError+=c.mass>.2?Math.abs(c.y/c.mass-c.ty/c.target)/(f.y1-f.y0):1;checked++;}
 cornerError/=Math.max(1,checked);
 return {score:error/Math.max(1,weight)+position**2*2+cornerError**2,closed,lost,position,cornerError};
}
function refine(base,palette,w,h,m,mask,strength=2,journal=[]){
 let out=base.slice(),reports=[];if(!m?.active||!strength)return {labels:out,reports};
 for(const f of m.features){const initial=measure(out,palette,f);let current=initial,tried=0,adopted=0,returned=0;
  const cells=f.cells.filter(c=>!mask[c.i]&&out[c.i]>=0).sort((a,b)=>((a.gap?1:0)+Math.abs(f.signal(palette[out[a.i]])-a.target))-((b.gap?1:0)+Math.abs(f.signal(palette[out[b.i]])-b.target))).reverse();
  const limit=Math.min(cells.length,10+strength*5);
  function attempt(indices,to,label){
   if(indices.some(i=>mask[i]||out[i]<0))return;const before=indices.map(i=>out[i]);if(before.every((v,j)=>v===to[j]))return;
   indices.forEach((i,j)=>out[i]=to[j]);const next=measure(out,palette,f);
   const safe=next.closed<=current.closed&&next.lost<=current.lost&&next.position<=Math.max(initial.position+.015,.035)&&next.cornerError<=Math.max(initial.cornerError,.035)+.005;
   const accepted=safe&&next.score<current.score-1e-5;
   const reason=accepted?`${label}：参照の明暗配置への誤差が減り、重要な線と位置の条件を維持`:
    next.closed>current.closed?'明るい隙間を塞ぐため取り消す':next.lost>current.lost?'参照で濃い線を失うため取り消す':next.cornerError>Math.max(initial.cornerError,.035)+.005?'口の線や口角の高さが参照から離れるため取り消す':!safe?'目・口の明暗の重心が許容範囲を外れるため取り消す':'配置の誤差を十分に減らせないため取り消す';
   journal.push({stage:'relation',candidateId:'relation-'+f.id+'-'+tried,part:f.id,indices,before,to,accepted,reason,scoreBefore:current.score,scoreAfter:next.score,scoreLabel:'参照の明暗・隙間・位置の誤差',evidenceBefore:{...current},evidenceAfter:{...next},candidateLabel:label,delta:0});tried++;
   if(accepted){current=next;adopted++;}else{indices.forEach((i,j)=>out[i]=before[j]);returned++;}
  }
  for(const c of cells.slice(0,limit)){
   const options=palette.map((p,j)=>({j,d:P.dist(P.lab(p),P.lab(c.mean))})).sort((a,b)=>a.d-b.d).slice(0,3);
   for(const opt of options){if(adopted>=3+strength*2)break;attempt([c.i],[opt.j],f.mouth?'口の線の濃さを比較':c.gap?'眼鏡と目の間の明るい部分を比較':'目の明暗の配置を比較');}
   // A genuine two-cell proposal: shift a dark edge into a neighbouring cell.
   if(adopted<3+strength*2)for(const n of f.cells.filter(n=>Math.abs(n.x-c.x)+Math.abs(n.y-c.y)===1&&!mask[n.i]&&out[n.i]>=0).slice(0,2)){
    if(out[c.i]!==out[n.i]&&Math.abs(c.target-n.target)>.25){attempt([c.i,n.i],[out[n.i],out[c.i]],f.mouth?'口の線を1ドット動かす案':'目の境界を1ドット動かす案');break;}
   }
  }
  reports.push({name:f.name,tried,adopted,returned,before:initial,after:current,gapCells:f.cells.filter(c=>c.gap).length});
 }
 return {labels:out,reports};
}
const api={model,measure,refine};if(typeof module!=='undefined')module.exports=api;root.FeatureRelations=api;
})(typeof globalThis!=='undefined'?globalThis:this);
