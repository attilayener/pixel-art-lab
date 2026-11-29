(function(root){'use strict';
const P=typeof module!=='undefined'?require('./core'):root.PixelCore;
const neighbors=(i,w,h)=>{let x=i%w,y=Math.floor(i/w);return [x?i-1:-1,x<w-1?i+1:-1,y?i-w:-1,y<h-1?i+w:-1].filter(j=>j>=0);};
function select(raw,w,h,points,seed,edits=[],excluded=null){
 const selection=new Uint8Array(w*h);if(!points||points.length<3||!seed)return selection;
 const d=Math.hypot((points[1].x-points[0].x)*w,(points[1].y-points[0].y)*h),cx=(points[0].x+points[1].x)*w/2,cy=(points[0].y+points[1].y)*h/2;
 if(!Number.isFinite(d)||d<3)return selection;
 const sx=Math.max(0,Math.min(w-1,Math.floor(seed.x*w))),sy=Math.max(0,Math.min(h-1,Math.floor(seed.y*h))),q=(sy*w+sx)*4;
 const color=P.lab([...raw.slice(q,q+3)]),allowed=new Uint8Array(w*h);
 if(raw[q+3]>=128)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let i=y*w+x;if(raw[i*4+3]<128||excluded?.[i])continue;
  if(Math.abs(x-cx)>d*1.95||y<cy-d*2.3||y>cy+d*1.35)continue;
  if(y>cy-d*.4&&Math.abs(x-cx)<d*.86)continue;
  const c=P.lab([...raw.slice(i*4,i*4+3)]);if(c[0]>=color[0]-48&&c[0]<=color[0]+24&&Math.hypot(c[1]-color[1],c[2]-color[2])<23)allowed[i]=1;
 }
 const starts=[];for(let y=Math.max(0,sy-1);y<=Math.min(h-1,sy+1);y++)for(let x=Math.max(0,sx-1);x<=Math.min(w-1,sx+1);x++)if(allowed[y*w+x])starts.push(y*w+x);
 const stack=starts;while(stack.length){const i=stack.pop();if(selection[i]||!allowed[i])continue;selection[i]=1;for(const n of neighbors(i,w,h))if(!selection[n]&&allowed[n])stack.push(n);}
 for(const e of edits){const rx=e.radius*w,ry=e.radius*h;for(let y=Math.max(0,Math.floor((e.y-e.radius)*h));y<Math.min(h,(e.y+e.radius)*h+1);y++)for(let x=Math.max(0,Math.floor((e.x-e.radius)*w));x<Math.min(w,(e.x+e.radius)*w+1);x++)if(((x+.5-e.x*w)/rx)**2+((y+.5-e.y*h)/ry)**2<=1){let i=y*w+x;if(!excluded?.[i]&&raw[i*4+3]>=128)selection[i]=e.add?1:0;}}
 return selection;
}
function topology(a,w,h){
 const seen=new Uint8Array(a.length);let components=0;
 for(let i=0;i<a.length;i++)if(a[i]>=0&&!seen[i]){components++;let stack=[i];seen[i]=1;while(stack.length)for(const n of neighbors(stack.pop(),w,h))if(a[n]>=0&&!seen[n]){seen[n]=1;stack.push(n);}}
 let euler4=0;for(let y=-1;y<h;y++)for(let x=-1;x<w;x++){let bits=[];for(const [dx,dy]of [[0,0],[1,0],[0,1],[1,1]])bits.push(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&a[(y+dy)*w+x+dx]>=0);let n=bits.filter(Boolean).length;if(n===1)euler4++;if(n===3)euler4--;if(n===2&&bits[0]===bits[3]&&bits[0]!==bits[1])euler4+=2;}
 return {components,holes:components-euler4/4};
}
function model(base,palette,w,h,selection,raw,protectedMask,anchors=[]){
 const ids=[...selection.keys()].filter(i=>selection[i]&&base[i]>=0),immutable=Uint8Array.from(protectedMask||new Uint8Array(base.length));
 if(ids.length<12)return {active:false,selection,ids,immutable};
 const xs=ids.map(i=>i%w),ys=ids.map(i=>Math.floor(i/w));let x0=Math.max(0,Math.min(...xs)-2),x1=Math.min(w,Math.max(...xs)+3),y0=Math.max(0,Math.min(...ys)-2),y1=Math.min(h,Math.max(...ys)+3);
 const boundary=ids.filter(i=>neighbors(i,w,h).some(n=>base[n]<0)),auto=[];
 if(boundary.length)for(const fn of [i=>i%w,i=>-i%w,i=>Math.floor(i/w),i=>-Math.floor(i/w)])auto.push(boundary.reduce((a,b)=>fn(a)<fn(b)?a:b));
 for(const p of anchors){const x=Math.max(0,Math.min(w-1,Math.floor(p.x*w))),y=Math.max(0,Math.min(h-1,Math.floor(p.y*h)));auto.push(y*w+x);}
 for(const i of auto){immutable[i]=1;for(const n of neighbors(i,w,h))immutable[n]=1;}
 const lab=palette.map(P.lab),reference=new Map(ids.map(i=>[i,P.lab([...raw.slice(i*4,i*4+3)])])),allowed=new Uint8Array(base.length);
 for(const i of ids){allowed[i]=1;for(const n of neighbors(i,w,h))if(base[n]<0&&!immutable[n])allowed[n]=1;}
 return {active:true,selection,ids,immutable,allowed,reference,lab,x0,x1,y0,y1,boundary,anchors:auto,base:base.slice(),topology:topology(base,w,h),maxOpacityChanges:Math.max(2,Math.min(16,Math.round(ids.length*.012)))};
}
function profiles(a,w,m){
 const rows=[],cols=[];for(let y=m.y0;y<m.y1;y++){let xs=[];for(let x=m.x0;x<m.x1;x++)if(a[y*w+x]>=0)xs.push(x);rows.push(xs.length?[xs[0],xs.at(-1)]:null);}
 for(let x=m.x0;x<m.x1;x++){let ys=[];for(let y=m.y0;y<m.y1;y++)if(a[y*w+x]>=0)ys.push(y);cols.push(ys.length?[ys[0],ys.at(-1)]:null);}
 return {rows,cols};
}
function measure(a,w,h,m){
 const p=profiles(a,w,m);let roughness=0,opacityChanges=0,transitions=0,fidelity=0;
 for(const axis of [p.rows,p.cols])for(let j=1;j<axis.length-1;j++)if(axis[j-1]&&axis[j]&&axis[j+1])for(let k=0;k<2;k++)roughness+=Math.min(4,Math.abs(axis[j-1][k]-2*axis[j][k]+axis[j+1][k]));
 for(let i=0;i<a.length;i++)if((a[i]<0)!==(m.base[i]<0))opacityChanges++;
 for(const i of m.ids)if(a[i]>=0){fidelity+=Math.min(4,(P.dist(m.lab[a[i]],m.reference.get(i))/20)**2);for(const n of [i+1,i+w])if(n<a.length&&m.selection[n]&&a[n]>=0&&((n===i+w)||(i%w<w-1))){let r=P.dist(m.reference.get(i),m.reference.get(n)),d=P.dist(m.lab[a[i]],m.lab[a[n]]);transitions+=Math.min(1.5,d/10)*(r>22?.25:1);}}
 return {roughness,opacityChanges,transitions,fidelity,score:roughness*.16+opacityChanges*.2+transitions*.2+fidelity*.5,profiles:p};
}
function shapeSafe(a,w,h,m,initial){
 const p=profiles(a,w,m);for(const axis of ['rows','cols'])for(let j=0;j<p[axis].length;j++){let a0=initial.profiles[axis][j],b=p[axis][j];if(!!a0!==!!b)return '髪の高さや幅の区間が失われる';if(a0&&a0.some((v,k)=>Math.abs(v-b[k])>1))return '元の外形から1ドットを超えて離れる';}
 const t=topology(a,w,h);if(t.components!==m.topology.components||t.holes!==m.topology.holes)return 'つながりや隙間の数が変わる';return null;
}
function refine(base,palette,w,h,m,strength=2,journal=[]){
 let out=base.slice();if(!m?.active||!strength)return {labels:out,report:null};
 const initial=measure(out,w,h,m);let current=initial,tried=0,adopted=0,returned=0,outlineAccepted=0,clusterAccepted=0;
 function attempt(indices,to,stage,label){
  if(indices.some(i=>!m.allowed[i]||m.immutable[i]))return;const before=indices.map(i=>out[i]);if(before.every((v,j)=>v===to[j]))return;
  indices.forEach((i,j)=>out[i]=to[j]);const next=measure(out,w,h,m);let reason=null;
  if(next.opacityChanges>m.maxOpacityChanges)reason='外形を書き換える量が上限を超える';
  if(!reason&&stage==='hair-cluster')for(let j=0;j<indices.length;j++){let i=indices[j],ref=m.reference.get(i);if(!ref)continue;const ns=neighbors(i,w,h).filter(n=>m.reference.has(n));const avg=ns.reduce((s,n)=>s+m.reference.get(n)[0],0)/Math.max(1,ns.length);if(ref[0]<avg-12&&m.lab[to[j]][0]>m.lab[before[j]][0]+8){reason='分かれ目や毛束を示す濃い線を薄くする';break;}}
  if(!reason&&stage==='hair-cluster'){
   const tiles=new Set(indices.map(i=>Math.floor(i%w/8)+','+Math.floor(i/w/8)));
   for(const tile of tiles){const [tx,ty]=tile.split(',').map(Number);let n=0,drift=0;for(let y=ty*8;y<Math.min(h,ty*8+8);y++)for(let x=tx*8;x<Math.min(w,tx*8+8);x++){const i=y*w+x;if(m.selection[i]&&out[i]>=0&&base[i]>=0){n++;drift+=m.lab[out[i]][0]-m.lab[base[i]][0];}}if(n&&Math.abs(drift/n)>3){reason='毛束の明るさの大きな配置が変わる';break;}}
  }
  if(!reason&&stage==='hair-outline')reason=shapeSafe(out,w,h,m,initial);
  const improves=stage==='hair-outline'?next.roughness<current.roughness&&next.score<current.score-1e-6:next.transitions<current.transitions-.05&&next.score<current.score-1e-6;
  const accepted=!reason&&improves;if(!reason&&!improves)reason=stage==='hair-outline'?'外形の凹凸と参照からのずれを合わせて改善できない':'色面のまとまりと元の色の配置を合わせて改善できない';
  const evidence=v=>({roughness:v.roughness,opacityChanges:v.opacityChanges,transitions:v.transitions,fidelity:v.fidelity});
  const xs=indices.map(i=>i%w),ys=indices.map(i=>Math.floor(i/w)),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  const focus=stage==='hair-cluster'?{x0:Math.max(m.x0,cx-11),x1:Math.min(m.x1,cx+12),y0:Math.max(m.y0,cy-10),y1:Math.min(m.y1,cy+11),name:cy<(m.y0+m.y1)/2?'髪の上側の毛束':cx<(m.x0+m.x1)/2?'左下の毛束':'右下の毛束'}:null;
  journal.push({stage,part:8,candidateId:'hair-'+tried,candidateLabel:label,indices,before,to,accepted,focus,reason:accepted?label+'：形の保護条件を満たし、凹凸・色面の評価を改善':reason+'ため戻す',scoreBefore:current.score,scoreAfter:next.score,scoreLabel:'髪の外形・色面と参照からのずれ',evidenceBefore:evidence(current),evidenceAfter:evidence(next),delta:0});tried++;
  if(accepted){current=next;adopted++;if(stage==='hair-outline')outlineAccepted++;else clusterAccepted++;}else{indices.forEach((i,j)=>out[i]=before[j]);returned++;}
 }
 // Only transparent pixels directly beside selected hair may be filled.
 const boundary=[...m.allowed.keys()].filter(i=>m.allowed[i]&&!m.immutable[i]&&neighbors(i,w,h).some(n=>base[n]<0)&&neighbors(i,w,h).some(n=>m.selection[n]));
 const ranked=boundary.map(i=>{let n=neighbors(i,w,h).filter(n=>out[n]>=0).length;return {i,rank:out[i]<0?n:4-n};}).sort((a,b)=>b.rank-a.rank||a.i-b.i);
 for(const {i}of ranked.slice(0,16+strength*12)){
  if(out[i]>=0)attempt([i],[-1],'hair-outline','外形の小さな出っ張りを削る案');
  else {const options=neighbors(i,w,h).filter(n=>m.selection[n]&&out[n]>=0).sort((a,b)=>m.lab[out[a]][0]-m.lab[out[b]][0]);if(options.length)attempt([i],[out[options[0]]],'hair-outline','外形の小さなくぼみを埋める案');}
 }
 // Small colour islands are proposed as whole clusters, not scanline noise.
 const seen=new Uint8Array(out.length),groups=[];
 for(const seed of m.ids)if(!seen[seed]&&out[seed]>=0){let stack=[seed],ids=[];seen[seed]=1;while(stack.length){let i=stack.pop();ids.push(i);for(const n of neighbors(i,w,h))if(m.selection[n]&&!seen[n]&&out[n]===out[seed]){seen[n]=1;stack.push(n);}}if(ids.length<=2+strength*3&&!ids.some(i=>m.immutable[i]))groups.push(ids);}
 const zone=ids=>{const x=ids.reduce((s,i)=>s+i%w,0)/ids.length,y=ids.reduce((s,i)=>s+Math.floor(i/w),0)/ids.length;return y<(m.y0+m.y1)/2?0:x<(m.x0+m.x1)/2?1:2;};
 groups.sort((a,b)=>zone(a)-zone(b)||a.length-b.length||a[0]-b[0]);
 const chosenGroups=[0,1,2].flatMap(z=>groups.filter(ids=>zone(ids)===z).slice(0,4+strength*3));
 for(const ids of chosenGroups){
  if(clusterAccepted>=6+strength*5)break;const options=new Map();for(const i of ids)for(const n of neighbors(i,w,h))if(m.selection[n]&&out[n]>=0&&!ids.includes(n)&&out[n]!==out[i]&&P.dist(m.lab[out[i]],m.lab[out[n]])<25)options.set(out[n],(options.get(out[n])||0)+1);
  for(const [color]of [...options].sort((a,b)=>b[1]-a[1]).slice(0,2))attempt(ids,ids.map(()=>color),'hair-cluster',ids.length+'ドットの近い色を毛束の面へまとめる案');
 }
 const blocks=[];
 for(let y=m.y0;y<m.y1;y+=4)for(let x=m.x0;x<m.x1;x+=4){let ids=[],counts=new Map();for(let dy=0;dy<4&&y+dy<m.y1;dy++)for(let dx=0;dx<4&&x+dx<m.x1;dx++){let i=(y+dy)*w+x+dx;if(m.selection[i]&&!m.immutable[i]&&out[i]>=0){ids.push(i);counts.set(out[i],(counts.get(out[i])||0)+1);}}if(ids.length>=6&&counts.size>1)blocks.push({ids,counts,diversity:counts.size});}
 blocks.sort((a,b)=>zone(a.ids)-zone(b.ids)||b.diversity-a.diversity||a.ids[0]-b.ids[0]);
 const chosenBlocks=[0,1,2].flatMap(z=>blocks.filter(b=>zone(b.ids)===z).slice(0,3+strength*2));
 for(const block of chosenBlocks){
  for(const [color]of [...block.counts].sort((a,b)=>b[1]-a[1]).slice(0,2)){
   const ids=block.ids.filter(i=>out[i]!==color&&P.dist(m.lab[out[i]],m.lab[color])<13);if(ids.length>=2)attempt(ids,ids.map(()=>color),'hair-cluster','同じ毛束の近い中間色を面でそろえる案');
  }
 }
 return {labels:out,report:{tried,adopted,returned,outlineAccepted,clusterAccepted,before:initial,after:current,changed:out.reduce((n,v,i)=>n+(v!==base[i]),0)}};
}
const api={select,model,measure,refine,topology};if(typeof module!=='undefined')module.exports=api;root.HairCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
