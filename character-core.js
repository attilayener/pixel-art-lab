(function(root){'use strict';
const P=typeof module!=='undefined'?require('./core.js'):root.PixelCore;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const names=['背景','服・胴体','髪・頭の外形','顔の面','左側の目','右側の目','口元','飾り・特徴'];
function guess(rgba,w,h){
 // A contrast-based position proposal, never a verified face detector.
 const at=(x,y)=>{let p=(clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1))*4;return .2126*rgba[p]+.7152*rgba[p+1]+.0722*rgba[p+2];};
 let best=null;for(let y=.30;y<.59;y+=.025)for(let d=.12;d<.27;d+=.025)for(let cx=.41;cx<.60;cx+=.035){let x1=cx-d/2,x2=cx+d/2;if(x1<.12||x2>.88)continue;let v=0;for(const x of [x1,x2]){let center=at(x*w,y*h),around=[at((x-.035)*w,y*h),at((x+.035)*w,y*h),at(x*w,(y-.045)*h),at(x*w,(y+.045)*h)];v+=around.reduce((a,b)=>a+b,0)/4-center;}v-=Math.abs(d-.17)*30;if(!best||v>best.v)best={v,points:[{x:x1,y},{x:x2,y},{x:cx,y:y+d*.72*w/h}]};}
 return best?best.points:[{x:.42,y:.45},{x:.58,y:.45},{x:.5,y:.57}];
}
function model(rgba,rw,rh,w,h,points,enabled=true){
 const part=new Uint8Array(w*h),protect=new Uint8Array(w*h);if(!enabled||!points||points.length<3)return {part,protect,features:[],names,active:false};
 const left=points[0],right=points[1],mouth=points[2],dx=(right.x-left.x)*w,dy=(right.y-left.y)*h,d=Math.hypot(dx,dy),cx=(left.x+right.x)*w/2,cy=(left.y+right.y)*h/2,mx=mouth.x*w,my=mouth.y*h;
 if(d<2||d>w*.7||my<cy+d*.12||my>cy+d*2.5)return {part,protect,features:[],names,active:false,error:'目と口の位置関係を確認してください。'};
 const faceY=(cy+my)*.5,faceRy=Math.max(d*.85,(my-cy)*1.25),faceRx=d*.95;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;let head=((x-cx)/(d*1.55))**2+((y-(cy-d*.3))/(d*1.85))**2<1;let face=((x-cx)/faceRx)**2+((y-faceY)/faceRy)**2<1;part[i]=head?2:y>my+d*.55&&Math.abs(x-mx)<d*2.1?1:0;if(face)part[i]=3;}
 const configs=[{id:4,name:names[4],p:left,rx:d*.34,ry:d*.29},{id:5,name:names[5],p:right,rx:d*.34,ry:d*.29},{id:6,name:names[6],p:mouth,rx:d*.43,ry:d*.23}],features=[];if(points[3])configs.push({id:7,name:names[7],p:points[3],rx:d*.40,ry:d*.55});
 for(const f of configs){let x0=clamp(Math.floor(f.p.x*w-f.rx),0,w-1),x1=clamp(Math.ceil(f.p.x*w+f.rx),0,w),y0=clamp(Math.floor(f.p.y*h-f.ry),0,h-1),y1=clamp(Math.ceil(f.p.y*h+f.ry),0,h);if((x1-x0)<2||(y1-y0)<2)continue;
  let samples=[];for(let y=Math.floor(y0*rh/h);y<Math.ceil(y1*rh/h);y++)for(let x=Math.floor(x0*rw/w);x<Math.ceil(x1*rw/w);x++){let i=(y*rw+x)*4;if(rgba[i+3]>=128)samples.push([rgba[i],rgba[i+1],rgba[i+2]]);}if(samples.length<4)continue;samples.sort((a,b)=>P.lab(a)[0]-P.lab(b)[0]);let light=samples.slice(Math.floor(samples.length*.55),Math.max(Math.floor(samples.length*.55)+1,Math.floor(samples.length*.9))),bg=[0,1,2].map(k=>light.reduce((a,c)=>a+c[k],0)/light.length),bgLab=P.lab(bg),contrasts=samples.map(c=>P.dist(P.lab(c),bgLab)).sort((a,b)=>a-b),scale=Math.max(12,contrasts[Math.floor(contrasts.length*.92)]);
  const signal=c=>clamp(P.dist(P.lab(c),bgLab)/scale,0,1);let cells=[];
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){let i=y*w+x,values=[],colors=[],best=null;for(let sy=Math.floor(y*rh/h);sy<Math.ceil((y+1)*rh/h);sy++)for(let sx=Math.floor(x*rw/w);sx<Math.ceil((x+1)*rw/w);sx++){let q=(sy*rw+sx)*4;if(rgba[q+3]<128)continue;let c=[rgba[q],rgba[q+1],rgba[q+2]],s=signal(c);values.push(s);colors.push(c);if(!best||s>best.s)best={c,s};}if(!values.length)continue;let mean=[0,1,2].map(k=>colors.reduce((a,c)=>a+c[k],0)/colors.length);cells.push({i,x:x-x0,y:y-y0,target:f.id===6&&values.reduce((a,b)=>a+b,0)/values.length>.10?Math.max(.75,values.reduce((a,b)=>a+b,0)/values.length):values.reduce((a,b)=>a+b,0)/values.length,mean,accent:best.c});protect[i]=1;part[i]=f.id;}
  if(cells.length)features.push({...f,x0,y0,x1,y1,cells,bgLab,scale,signal});
 }
 return {part,protect,features,names,active:true};
}
function descriptor(values,cells,width,height){let mass=0,x=0,y=0,rows=new Float64Array(height),cols=new Float64Array(width);values.forEach((v,k)=>{mass+=v;x+=v*cells[k].x;y+=v*cells[k].y;rows[cells[k].y]+=v;cols[cells[k].x]+=v;});return {mass:mass/cells.length,x:mass?x/mass/Math.max(1,width-1):.5,y:mass?y/mass/Math.max(1,height-1):.5,rows:[...rows].map(v=>v/width),cols:[...cols].map(v=>v/height)};}
function refine(base,palette,w,h,m,mask,strength=1,journal=[]){let out=base.slice(),reports=[];if(!m.active||!strength)return {labels:out,reports};
 for(const f of m.features){const signals=palette.map(f.signal),width=f.x1-f.x0,height=f.y1-f.y0,target=f.cells.map(c=>c.target),goal=descriptor(target,f.cells,width,height);
  function score(a){let values=f.cells.map(c=>a[c.i]>=0?signals[a[c.i]]:0),desc=descriptor(values,f.cells,width,height),shape=values.reduce((s,v,j)=>s+(v-target[j])**2,0)/values.length,profile=desc.rows.reduce((s,v,j)=>s+(v-goal.rows[j])**2,0)/height+desc.cols.reduce((s,v,j)=>s+(v-goal.cols[j])**2,0)/width,color=f.cells.reduce((s,c)=>s+(a[c.i]>=0?Math.min(P.dist(P.lab(palette[a[c.i]]),P.lab(c.mean)),80)/80:1),0)/f.cells.length;return shape*6+profile*2+(desc.mass-goal.mass)**2*3+((desc.x-goal.x)**2+(desc.y-goal.y)**2)*2+color*.15;}
  let startScore=score(out),current=startScore,tried=0,adopted=0;
  let candidates=f.cells.filter(c=>!mask[c.i]&&out[c.i]>=0).sort((a,b)=>Math.abs(signals[out[b.i]]-b.target)-Math.abs(signals[out[a.i]]-a.target));
  for(let pass=0;pass<2;pass++)for(const cell of candidates.slice(0,Math.min(32,8+strength*8))){let old=out[cell.i],best=old,bestScore=current,options=new Set();for(const color of [cell.mean,cell.accent]){let labs=P.lab(color),sorted=palette.map((c,k)=>({k,d:P.dist(P.lab(c),labs)})).sort((a,b)=>a.d-b.d);sorted.slice(0,2).forEach(c=>options.add(c.k));}for(const c of options){if(c===old)continue;out[cell.i]=c;let next=score(out);out[cell.i]=old;tried++;if(next<bestScore-.0001){best=c;bestScore=next;}else if(next>=current-.0001&&pass===0&&tried<=20){journal.push({stage:'character',part:f.id,indices:[cell.i],before:[old],to:c,accepted:false,reason:`${f.name}：元画像の形・位置との誤差を十分に減らせないため戻す`,scoreBefore:current,scoreAfter:next,delta:P.dist(P.lab(palette[old]),P.lab(palette[c]))});}}
   if(best!==old){journal.push({stage:'character',part:f.id,indices:[cell.i],before:[old],to:best,accepted:true,reason:`${f.name}：元画像の形・位置との誤差を減らす描き直し`,scoreBefore:current,scoreAfter:bestScore,delta:P.dist(P.lab(palette[old]),P.lab(palette[best]))});out[cell.i]=best;current=bestScore;adopted++;}}
  reports.push({name:f.name,before:startScore,after:current,tried,adopted});
 }return {labels:out,reports};}
const api={guess,model,refine,names};if(typeof module!=='undefined')module.exports=api;root.CharacterCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
