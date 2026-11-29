(function(root){
'use strict';
const labCache=new Map();
function lab(c){const key=c.join(',');if(labCache.has(key))return labCache.get(key);let [r,g,b]=c.map(v=>{v/=255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92});let xyz=[(r*.4124564+g*.3575761+b*.1804375)/.95047,r*.2126729+g*.7151522+b*.072175,(r*.0193339+g*.119192+b*.9503041)/1.08883].map(v=>v>.008856?Math.cbrt(v):7.787*v+16/116);const out=[116*xyz[1]-16,500*(xyz[0]-xyz[1]),200*(xyz[1]-xyz[2])];if(labCache.size>50000)labCache.clear();labCache.set(key,out);return out;}
function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
function quantize(rgba,w,h,count,weights=null,seeds=[]){
 const hist=new Map();for(let i=0;i<w*h;i++){if(rgba[i*4+3]<128)continue;let c=[rgba[i*4],rgba[i*4+1],rgba[i*4+2]],key=c.map(v=>v>>3).join(','),weight=weights?Math.max(1,weights[i]||1):1;let q=hist.get(key);if(!q)hist.set(key,q={c:[0,0,0],n:0});q.n+=weight;c.forEach((v,k)=>q.c[k]+=v*weight);}
 for(const seed of seeds){const c=seed.color,key=c.map(v=>v>>3).join(','),weight=seed.weight||8;let q=hist.get(key);if(!q)hist.set(key,q={c:[0,0,0],n:0});q.n+=weight;c.forEach((v,k)=>q.c[k]+=v*weight);}
 const entries=[...hist.values()].map(q=>({c:q.c.map(v=>v/q.n),n:q.n}));let boxes=entries.length?[entries]:[];
 function range(b){let lo=[255,255,255],hi=[0,0,0];for(const q of b)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q.c[k]);hi[k]=Math.max(hi[k],q.c[k]);}let rs=hi.map((v,k)=>v-lo[k]);return {span:Math.max(...rs),axis:rs.indexOf(Math.max(...rs))};}
 while(boxes.length<count){let chosen=-1,score=-1;boxes.forEach((b,i)=>{let s=range(b).span*Math.sqrt(b.reduce((a,q)=>a+q.n,0));if(b.length>1&&s>score){score=s;chosen=i;}});if(chosen<0)break;let b=boxes.splice(chosen,1)[0],k=range(b).axis;b.sort((a,z)=>a.c[k]-z.c[k]);let n=b.reduce((a,q)=>a+q.n,0),sum=0,j=0;while(j<b.length-1&&sum<n/2)sum+=b[j++].n;j=Math.max(1,j);boxes.push(b.slice(0,j),b.slice(j));}
 let palette=boxes.map(b=>{let n=b.reduce((a,q)=>a+q.n,0);return [0,1,2].map(k=>Math.round(b.reduce((a,q)=>a+q.c[k]*q.n,0)/n));});
 // Refinement in perceptual space; centers remain displayable RGB colors.
 for(let iter=0;iter<4;iter++){let pl=palette.map(lab),s=palette.map(()=>[0,0,0,0]);for(const q of entries){let l=lab(q.c),best=0,d=Infinity;pl.forEach((p,j)=>{let z=dist(l,p);if(z<d){d=z;best=j;}});q.c.forEach((v,k)=>s[best][k]+=v*q.n);s[best][3]+=q.n;}palette=palette.map((p,j)=>s[j][3]?s[j].slice(0,3).map(v=>Math.round(v/s[j][3])):p);}
 palette=palette.filter((p,i,a)=>a.findIndex(q=>q.join()==p.join())==i).sort((a,b)=>lab(a)[0]-lab(b)[0]);let pl=palette.map(lab),labels=new Int16Array(w*h).fill(-1);for(let i=0;i<labels.length;i++){if(rgba[i*4+3]<128)continue;let l=lab([rgba[i*4],rgba[i*4+1],rgba[i*4+2]]),d=Infinity;pl.forEach((p,j)=>{let z=dist(l,p);if(z<d){d=z;labels[i]=j;}});}return {labels,palette};
}
function neighbors(i,w,h,diag=false){let x=i%w,y=Math.floor(i/w),out=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy||!diag&&Math.abs(dx)+Math.abs(dy)!=1)continue;if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)out.push((y+dy)*w+x+dx);}return out;}
function components(a,w,h){let seen=new Uint8Array(a.length),out=[];for(let i=0;i<a.length;i++){if(seen[i]||a[i]<0)continue;let q=[i];seen[i]=1;for(let k=0;k<q.length;k++)for(const n of neighbors(q[k],w,h))if(!seen[n]&&a[n]===a[i]){seen[n]=1;q.push(n);}out.push(q);}return out;}
function organize(base,palette,w,h,mask,strength,keepDetails=true,journal=null){let a=base.slice(),pl=palette.map(lab),changed=0;if(!strength)return {labels:a,changed};const limit=[0,1,3,6][strength],delta=[0,10,17,25][strength];
 for(const region of components(base,w,h)){if(region.length>limit||region.some(i=>mask[i]))continue;let old=base[region[0]],boundary=new Map(),touchesAlpha=false;for(const i of region)for(const n of neighbors(i,w,h)){if(base[n]<0)touchesAlpha=true;else if(base[n]!==old)boundary.set(base[n],(boundary.get(base[n])||0)+1);}if(!boundary.size||touchesAlpha)continue;
 let best=-1,score=Infinity;for(const [c,n]of boundary){let d=dist(pl[old],pl[c]);if(d<=delta&&d-n*.7<score){score=d-n*.7;best=c;}}if(best<0){if(journal){let c=[...boundary.keys()].sort((a,b)=>dist(pl[old],pl[a])-dist(pl[old],pl[b]))[0];journal.push({stage:'cluster',indices:region.slice(),before:region.map(i=>a[i]),to:c,accepted:false,reason:'周囲との色差が大きいので、この色を残す',delta:dist(pl[old],pl[c])});}continue;}
 // High contrast accents remain even if they are only one pixel wide.
 if(keepDetails&&region.length<=2&&Math.min(...[...boundary.keys()].map(c=>dist(pl[old],pl[c])))>9){if(journal)journal.push({stage:'cluster',indices:region.slice(),before:region.map(i=>a[i]),to:best,accepted:false,reason:'小さくても周囲から目立つ点なので、細部として残す',delta:dist(pl[old],pl[best])});continue;}
 if(journal)journal.push({stage:'cluster',indices:region.slice(),before:region.map(i=>a[i]),to:best,accepted:true,reason:'近い色の小さな塊をまとめ、細かなノイズを減らす',delta:dist(pl[old],pl[best])});
 for(const i of region){a[i]=best;changed++;}
 }return {labels:a,changed};}
function connectedRing(a,i,color,w,h,diagonal){const ns=neighbors(i,w,h,true).filter(n=>a[n]===color),left=new Set(ns);let count=0;while(left.size){count++;let q=[left.values().next().value];left.delete(q[0]);for(let j=0;j<q.length;j++)for(const n of neighbors(q[j],w,h,diagonal))if(left.has(n)){left.delete(n);q.push(n);}}return count;}
function contour(base,palette,w,h,mask,strength,keepDetails=true,journal=null){let a=base.slice(),pl=palette.map(lab),changed=0;if(!strength)return {labels:a,changed};const cap=[0,12,20,28][strength];for(let pass=0;pass<strength;pass++){let start=a.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let i=y*w+x,old=a[i];if(old<0||mask[i])continue;let ns=neighbors(i,w,h),ring=neighbors(i,w,h,true);if(ring.some(n=>a[n]<0))continue;let counts=new Map();for(const n of ns)counts.set(a[n],(counts.get(a[n])||0)+1);let target=[...counts].sort((a,b)=>b[1]-a[1])[0];if(!target||target[0]===old||target[1]<3)continue;let c=target[0],own=ns.filter(n=>a[n]===old).length;let reason='';if(!own)reason='この色の最後の点を消さない';else if(dist(pl[old],pl[c])>cap)reason='境界の色差が大きいため、輪郭を残す';else if(keepDetails&&ring.filter(n=>a[n]===old).length<=2)reason='細い部分や小さな特徴を優先して残す';
 // A local simple-point guard: do not split or erase a color component,
 // or join distinct neighbor components (check 4- and 8-connectivity).
 if(!reason&&[false,true].some(diag=>connectedRing(a,i,old,w,h,diag)!==1||connectedRing(a,i,c,w,h,diag)!==1))reason='線が切れたり、別の塊がつながったりするため戻す';
 if(start[i]!==old)continue;if(journal)journal.push({stage:'contour',indices:[i],before:[old],to:c,accepted:!reason,reason:reason||'接続を保ちながら、色境界の小さな突起を整える',delta:dist(pl[old],pl[c])});if(reason)continue;a[i]=c;changed++;}}
 return {labels:a,changed};}
function rgba(labels,palette){let out=new Uint8ClampedArray(labels.length*4);labels.forEach((v,i)=>{if(v>=0){out.set(palette[v],i*4);out[i*4+3]=255;}});return out;}
function stats(labels,w,h){let c=components(labels,w,h);return {colors:new Set([...labels].filter(i=>i>=0)).size,clusters:c.length,singles:c.filter(q=>q.length===1).length};}
const api={lab,dist,quantize,organize,contour,rgba,stats,components};if(typeof module!=='undefined')module.exports=api;root.PixelCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
