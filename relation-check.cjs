const assert=require('node:assert/strict'),F=require('./feature-relations'),R=require('./part-planner');
const w=32,h=32,s=4,rw=w*s,rh=h*s,palette=[[238,207,180],[35,28,25],[255,246,227],[120,83,130]],raw=new Uint8ClampedArray(rw*rh*4);
for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){let px=x/s,py=y/s,c=palette[0];for(const cx of [10,22]){let e=((px-cx)/4)**2+((py-11)/3.2)**2;if(e<1)c=palette[2];if(e>.7&&e<1.2)c=palette[1];if(((px-cx)/1.5)**2+((py-11)/2)**2<1)c=palette[3];}if(Math.abs(py-21)<.35&&px>13&&px<19)c=palette[1];raw.set([...c,255],(y*rw+x)*4);}
const points=[{x:10/w,y:11/h},{x:22/w,y:11/h},{x:16/w,y:21/h}],m=F.model(raw,rw,rh,w,h,points,true,true);assert(m.active);assert.equal(m.features.length,3);assert(m.features.some(f=>f.cells.some(c=>c.gap)));
let base=new Int16Array(w*h).fill(0);for(const f of m.features)for(const c of f.cells)base[c.i]=palette.reduce((best,p,j)=>Math.abs(f.signal(p)-c.target)<Math.abs(f.signal(palette[best])-c.target)?j:best,0);
for(const f of m.features)for(const c of f.cells.filter(c=>c.gap).slice(0,2))base[c.i]=1;
const mask=new Uint8Array(w*h),journal=[],result=F.refine(base,palette,w,h,m,mask,3,journal);
assert(journal.some(d=>d.accepted));assert(journal.some(d=>!d.accepted));assert(journal.some(d=>d.indices.length===2));
for(const r of result.reports){assert(r.after.closed<=r.before.closed);assert(r.after.lost<=r.before.lost);assert(r.after.score<=r.before.score+1e-9);}
let state=base.slice();for(const d of journal){assert.deepEqual(d.before,d.indices.map(i=>state[i]));if(d.accepted)d.indices.forEach((i,j)=>state[i]=d.to[j]);}
assert.deepEqual(state,result.labels);
const replay=R.buildReplay(base,palette,w,h,journal);assert.deepEqual(replay.final,result.labels);assert.equal(replay.events.filter(e=>e.kind==='trial'&&e.candidateId).length,journal.length);assert.equal(replay.events.filter(e=>e.kind==='reject'&&e.candidateId).length,journal.filter(d=>!d.accepted).length);
state=new Int16Array(base.length).fill(-1);for(const e of replay.events)for(const [i,from,to]of e.pixels){assert.equal(state[i],from);state[i]=to;}assert.deepEqual(state,result.labels);
assert.deepEqual(F.refine(base,palette,w,h,m,new Uint8Array(base.length).fill(1),3).labels,base);assert.deepEqual(F.refine(base,palette,w,h,m,mask,0).labels,base);
const alpha=base.slice();alpha[10*w+10]=-1;assert.equal(F.refine(alpha,palette,w,h,m,mask,3).labels[10*w+10],-1);
assert(F.model(raw,rw,rh,w,h,points,true,false).features.every(f=>f.cells.every(c=>!c.gap)));assert(!F.model(raw,rw,rh,w,h,points,false,true).active);
assert([...result.labels].every(i=>i>=-1&&i<palette.length));
console.log('PASS: genuine accepted/rejected/two-cell trials, gap and line guards, protection, transparency, no-glasses mode, disabled mode, all trials replayed, exact rollback and final-image parity.');
