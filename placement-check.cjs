const assert=require('node:assert/strict');require('./dither-core.js');const p=require('./placement-core.js');
for(let n=0;n<=16;n++){let count=0;for(let y=0;y<4;y++)for(let x=0;x<4;x++){count+=p.renderBit(x,y,n/16);if(n<16)assert(!p.renderBit(x,y,n/16)||p.renderBit(x,y,(n+1)/16));}assert.equal(count,n);}
const w=96,h=64,rgba=new Uint8ClampedArray(w*h*4),pal=[[0,0,0],[255,255,255]],base=new Int16Array(w*h),mask=new Uint8Array(w*h),parts=new Uint8Array(w*h),shades=new Uint8Array(w*h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,t=.15+.7*x/(w-1),v=Math.round(255*(1.055*t**(1/2.4)-.055));rgba.set([v,v,v,y===0?0:255],i*4);base[i]=y===0?-1:Number(p.renderBit(x+(x>=48?1:0),y,t));}mask[30*w+48]=1;parts[20*w+48]=3;shades[40*w+48]=2;
const r=p.refine(rgba,pal,w,h,base,{mask,parts,shades,width:8,polishBudget:32});assert(r.accepted>0&&r.rejected>0);assert(r.eligible>0);assert(r.polishPixels<=32);assert.deepEqual(r,p.refine(rgba,pal,w,h,base,{mask,parts,shades,width:8,polishBudget:32}));
for(let i=0;i<base.length;i++){assert.equal(r.adaptive[i]<0,base[i]<0);if(mask[i]||parts[i]===3||shades[i]===2)assert.equal(r.adaptive[i],base[i]);assert(r.adaptive[i]<pal.length);}
const actual=base.slice();for(const d of r.history){d.indices.forEach((i,j)=>assert.equal(actual[i],d.before[j]));assert.equal(d.accepted,d.scoreAfter<d.scoreBefore-1e-10);if(d.kind==='polish'){assert.equal(d.indices.length,2);assert.deepEqual([...d.before].sort(),[...d.to].sort());}if(d.accepted)d.indices.forEach((i,j)=>actual[i]=d.to[j]);}assert.deepEqual(actual,r.adaptive);
const replay=p.replay(r,w,h),pixels=new Int16Array(w*h).fill(-1);for(const e of replay.events)for(const [i,from,to]of e.pixels){assert.equal(pixels[i],from);pixels[i]=to;}assert.deepEqual(pixels,r.adaptive);assert.deepEqual(replay.final,r.adaptive);assert(replay.events.some(e=>e.kind==='reject'));
const none=p.refine(rgba,pal,w,h,base,{mask:new Uint8Array(w*h).fill(1)});assert.deepEqual(none.adaptive,base);assert.equal(none.history.length,0);
assert.equal(p.refine(rgba,pal,w,h,base,{polishBudget:0}).counts.polish.accepted,0);
assert.equal(p.refine(rgba,pal,w,h,base,{polishBudget:1}).polishPixels,0);
const line=rgba.slice(),lineBase=base.slice();for(let x=0;x<w;x++){line.set([0,0,0,255],(32*w+x)*4);lineBase[32*w+x]=0;}const lineResult=p.refine(line,pal,w,h,lineBase);for(let x=0;x<w;x++)assert.equal(lineResult.adaptive[32*w+x],0);
const transparent=p.refine(new Uint8ClampedArray(4),[],1,1,new Int16Array([-1]));assert.deepEqual(p.replay(transparent,1,1).final,new Int16Array([-1]));
console.log('PASS: nested densities, deterministic transitions, halo scoring, protected lines/parts/alpha, bounded count-preserving swaps, actual decisions, chronological sampled replay and exact final parity.');console.log(r.counts);
