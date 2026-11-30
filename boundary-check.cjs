const assert=require('node:assert/strict'),C=require('./boundary-core.js');
const palette=[[20,18,24],[60,42,50],[105,65,65],[160,100,90],[220,165,140],[255,220,190]],w=20,h=20,base=new Int16Array(w*h).fill(-1);
for(let y=3;y<17;y++)for(let x=3;x<17;x++)base[y*w+x]=x===3||x===16||y===3||y===16?1:x===9?0:4;
assert.deepEqual(C.run(base,palette,w,h,{enabled:false}).adaptive,base);
const stroke=(tool,fixed=false)=>({tool,fixed,radius:.9,points:[{x:.5,y:.5}]});
let maps=C.raster([stroke('2',true),stroke('3')],w,h);assert(maps.mode.every(v=>v===2));assert(maps.fixed.every(v=>v===1));
maps=C.raster([stroke('2',true),stroke('erase'),stroke('3')],w,h);assert(maps.mode.every(v=>v===3));assert(maps.fixed.every(v=>v===0));
maps=C.raster([stroke('protect'),stroke('1'),stroke('erase')],w,h);assert(maps.protect.every(v=>v===1));assert(maps.mode.every(v=>v===0));
maps=C.raster([stroke('protect'),stroke('unprotect')],w,h);assert(maps.protect.every(v=>v===0));
const all=[];
for(let mode=1;mode<=4;mode++){
 const settings={enabled:true,policy:'crisp',rim:true,light:-Math.PI/2},maps=C.raster([stroke(String(mode),true)],w,h),protect=new Uint8Array(w*h);protect[3*w+3]=1;
 const r=C.run(base,palette,w,h,settings,maps,protect);all.push(r);
 assert.deepEqual(r,C.run(base,palette,w,h,settings,maps,protect));assert(r.report.accepted>0);assert.equal(r.adaptive[3*w+3],base[3*w+3]);
 assert(r.adaptive.every((v,i)=>(v<0)===(base[i]<0)&&v<palette.length));assert(r.history.every(d=>d.mode===mode));assert(r.report.unsatisfied>0);
 const upstream={events:[{pixels:[...base].map((v,i)=>[i,-1,v]),kind:'paint',stage:'基準',text:'基準',at:0},{pixels:[],kind:'finish',at:0}],final:base,summary:{accepted:0,rejected:0}};
 const replay=C.appendReplay(upstream,r,w,h),current=new Int16Array(base.length).fill(-1);
 for(const e of replay.events)for(const [i,from,to]of e.pixels){assert.equal(current[i],from);current[i]=to;}
 assert.deepEqual(current,r.adaptive);assert.deepEqual(replay.final,r.adaptive);assert.equal(replay.summary.accepted,r.report.accepted);
 assert.equal(replay.events.filter(e=>e.kind==='finish').length,1);assert.equal(upstream.events.length,2);
}
assert(new Set(all.map(r=>JSON.stringify([...r.adaptive]))).size===4);
const flat=new Int16Array(49).fill(4),flatMaps=C.raster([stroke('2',true)],7,7),r=C.run(flat,palette,7,7,{enabled:true},flatMaps);
assert.equal(r.adaptive[24],4);assert(r.report.noBoundary>0);
const blocked=C.raster([stroke('protect')],w,h);assert.deepEqual(C.run(base,palette,w,h,{enabled:true,policy:'crisp'},blocked).adaptive,base);
assert.equal(C.appendReplay({final:base},null,w,h).final,base);
console.log('PASS: off parity, deterministic four methods, fixed/prefer/erase precedence, protection, palette/alpha invariants, absent boundaries, chronological trial/revert replay and final parity.');
