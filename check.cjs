const assert=require('node:assert/strict'),c=require('./core.js');
let p=[[30,40,50],[35,45,55],[240,230,200],[255,255,255]],a=new Int16Array(81).fill(0);a[40]=1;a[20]=3;let mask=new Uint8Array(81);
assert.deepEqual(c.organize(a,p,9,9,mask,0).labels,a);assert.deepEqual(c.contour(a,p,9,9,mask,0).labels,a);
let b=c.organize(a,p,9,9,mask,2).labels;assert.equal(b[40],0);assert.equal(b[20],3);mask[40]=1;assert.equal(c.organize(a,p,9,9,mask,3).labels[40],1);
let d=new Uint8ClampedArray([255,0,0,255,0,255,0,255,0,0,255,255,200,100,50,0]);for(let n of [1,2,4]){let q=c.quantize(d,2,2,n);assert(q.palette.length<=n);assert.equal(q.labels[3],-1);assert.deepEqual(c.quantize(d,2,2,n),q);}
let fixture=new Int16Array(49).fill(0);for(let y=2;y<5;y++)for(let x=2;x<5;x++)fixture[y*7+x]=1;fixture[1*7+3]=1;let r=c.contour(fixture,p,7,7,new Uint8Array(49),3,false).labels;assert.equal(r[10],0);assert.equal(c.components(r,7,7).length,c.components(fixture,7,7).length);
let seed=123;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/2**32;}
for(let trial=0;trial<80;trial++){let arr=Int16Array.from({length:256},()=>Math.floor(rand()*5)-1),m=Uint8Array.from({length:256},()=>rand()<.1?1:0);let o=c.organize(arr,p,16,16,m,3),e=c.contour(o.labels,p,16,16,m,3);for(let i=0;i<arr.length;i++){assert.equal(arr[i]<0,e.labels[i]<0);if(m[i])assert.equal(e.labels[i],arr[i]);assert(e.labels[i]>=-1&&e.labels[i]<p.length);}}
console.log('PASS: palette cap, determinism, transparency, protected pixels, disabled stages, accent retention, contour fixture, 80 randomized invariants.');
const replay=require('./part-planner.js');
for(let trial=0;trial<30;trial++){
 let arr=Int16Array.from({length:256},()=>Math.floor(rand()*5)-1),m=Uint8Array.from({length:256},()=>rand()<.12?1:0),journal=[];
 let b=c.organize(arr,p,16,16,m,3,true,journal),z=c.contour(b.labels,p,16,16,m,3,true,journal);
 assert.deepEqual(b.labels,c.organize(arr,p,16,16,m,3,true).labels);assert.deepEqual(z.labels,c.contour(b.labels,p,16,16,m,3,true).labels);
 let r=replay.buildReplay(arr,p,16,16,journal),state=new Int16Array(256).fill(-1);
 for(const event of r.events)for(const [i,before,after]of event.pixels){assert.equal(state[i],before,'history must match the actual previous state');state[i]=after;}
 assert.deepEqual(state,z.labels,'replay must finish at the comparison result');assert.deepEqual(r.final,z.labels);
 assert.equal(r.summary.accepted,journal.filter(q=>q.accepted).length);assert.equal(r.summary.rejected,journal.filter(q=>!q.accepted).length);
}
console.log('PASS: 30 randomized replay histories, reversible edits, journal parity, final result equality, decision counts.');
let weighted=c.quantize(d,2,2,2,new Uint8Array([1,7,10,1]),[{color:[240,160,30],weight:40}]);assert(weighted.palette.length<=2);assert.equal(weighted.labels[3],-1);
let dependencyJournal=[{indices:[0,1],before:[0,0],to:1,accepted:false,stage:'cluster',delta:1,reason:'test'},{indices:[1],before:[0],to:1,accepted:true,stage:'contour',delta:1,reason:'test'}];let dependencyReplay=replay.buildReplay(new Int16Array([0,0]),p,2,1,dependencyJournal,{active:true,part:new Uint8Array([1,0]),names:['A','B']});assert.deepEqual([...dependencyReplay.final],[0,1]);
console.log('PASS: feature-weighted palette cap and cross-part decision dependencies.');
