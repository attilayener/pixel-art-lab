const assert=require('node:assert/strict'),d=require('./dither-core.js');
assert.deepEqual(d.layout(1024,1536,640,480),{x:160,y:0,w:320,h:480});assert.deepEqual(d.layout(640,400,640,400),{x:0,y:0,w:640,h:400});
const w=128,h=80,rgba=new Uint8ClampedArray(w*h*4),mask=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=Math.round(x/(w-1)*255);rgba.set([v,v,v,y===0?0:255],i*4);if(x===64)mask[i]=1;}
const a=d.convert(rgba,w,h,[[0,0,0],[255,255,255]],{mask}),b=d.convert(rgba,w,h,[[0,0,0],[255,255,255]],{mask});assert.deepEqual(a,b);assert(a.accepted>0);assert(a.adaptive.some((v,i)=>v!==a.base[i]));
for(let i=0;i<w*h;i++){assert.equal(a.adaptive[i]<0,rgba[i*4+3]<128);if(mask[i]){assert.equal(a.base[i],a.adaptive[i]);assert.equal(a.base[i],a.ordered[i]);}assert(a.adaptive[i]<a.palette.length);}
const replay=d.replay(a,w,h),pixels=new Int16Array(w*h).fill(-1);for(const e of replay.events)for(const [i,from,to]of e.pixels){assert.equal(pixels[i],from);pixels[i]=to;}assert.deepEqual(pixels,a.adaptive);assert.deepEqual(replay.final,a.adaptive);
// Half-light field: 50% coverage of black/white in linear light, not a gamma-space 50% gray.
const field=new Uint8ClampedArray(32*32*4);for(let i=0;i<1024;i++)field.set([188,188,188,255],i*4);const f=d.convert(field,32,32,[[0,0,0],[255,255,255]]);const coverage=f.ordered.reduce((s,v)=>s+v,0)/1024;assert(Math.abs(coverage-.5)<.07);assert(f.adaptive.some(v=>v===0)&&f.adaptive.some(v=>v===1));
for(let i=0;i<1024;i++)field.set([0,0,0,255],i*4);assert(d.convert(field,32,32,[[0,0,0],[255,255,255]]).adaptive.every(v=>v===0));
const snapped=d.convert(rgba,w,h,[[12,57,119],[210,232,250]]);assert(snapped.palette.flat().every(v=>v%17===0));
console.log('PASS: fixed canvas geometry, shared RGB444 palette, deterministic density, linear-light tone, protection, transparency, flat-color retention, real decisions and exact replay.');
