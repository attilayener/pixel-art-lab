'use strict';
const assert=require('assert');
const PixelQA=require('./qa-core.js');

// 1. PAR presets (R35)
assert.strictEqual(PixelQA.parPresets.square.scaleX,1);
assert(Math.abs(PixelQA.parPresets.sfc.scaleX-8/7)<1e-9,'SFC PAR should be 8/7');
assert(Math.abs(PixelQA.parPresets.cps.scaleX-7/9)<1e-9,'CPS PAR should be 7/9');

// 2. NTSC chroma bleed blends alternating stripe colors & preserves alpha & determinism (R36)
const w=8,h=4,stripe=new Uint8ClampedArray(w*h*4);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const p=(y*w+x)*4;
 if(x===0){stripe.set([0,0,0,0],p);continue;}
 stripe.set(x%2?[255,40,40,255]:[40,40,255,255],p);
}
const ntsc1=PixelQA.applyCrtEffects(stripe,w,h,{ntsc:true});
const ntsc2=PixelQA.applyCrtEffects(stripe,w,h,{ntsc:true});
assert.deepStrictEqual(ntsc1,ntsc2,'NTSC filter must be deterministic');
assert.strictEqual(ntsc1[3],0,'Transparent pixels must stay transparent');
// Interior red/blue pixels should blend toward purple (R and B closer than raw 255 vs 40)
const pRed=(1*w+3)*4;
assert(ntsc1[pRed]<255&&ntsc1[pRed+2]>40,'NTSC horizontal bleed should mix neighboring chroma');

// 3. Bloom expands high-luma pixel into dark neighbor without touching transparent pixels (R36)
const bloomSrc=new Uint8ClampedArray(3*3*4);
for(let i=0;i<9;i++)bloomSrc.set([20,20,20,255],i*4);
bloomSrc.set([255,255,255,255],4*4);
bloomSrc.set([0,0,0,0],0);
const bloomed=PixelQA.applyCrtEffects(bloomSrc,3,3,{bloom:true});
assert.strictEqual(bloomed[3],0,'Bloom must preserve transparency');
assert(bloomed[1*4]>20,'Bloom should brighten dark neighbor next to white dot');

// 4. QA views: grayscale & silhouette (R37)
const gs=PixelQA.renderQaView(stripe,w,h,'grayscale');
assert.strictEqual(gs[3],0,'Grayscale preserves alpha');
assert.strictEqual(gs[4],gs[5],'Grayscale R===G');
assert.strictEqual(gs[5],gs[6],'Grayscale G===B');
const sil=PixelQA.renderQaView(stripe,w,h,'silhouette');
assert.strictEqual(sil[3],0,'Silhouette preserves alpha');
assert.strictEqual(sil[4],230,'Silhouette fills opaque pixels uniformly');

// 5. Diagnostics: orphan pixel, L-double, 8x8 tile flip-invariant reuse & >15 color overflow (R34, R38, R42)
const pal=[[10,10,10],[220,220,220],[120,120,120]];
const labels=new Int32Array(16*8).fill(2);
// Place an orphan white pixel at (4,4)
labels[4*16+4]=1;
// Place an L-clump of dark pixels at (1,1),(2,1),(1,2)
labels[1*16+1]=0;labels[1*16+2]=0;labels[2*16+1]=0;
// Right 8x8 tile (x=8..15) is exact horizontal mirror of left 8x8 tile -> uniqueTiles should be 1!
for(let y=0;y<8;y++)for(let x=0;x<8;x++)labels[y*16+(15-x)]=labels[y*16+x];
const diag=PixelQA.diagnose(labels,pal,16,8);
assert.strictEqual(diag.orphanCount,2,'Should detect both mirrored orphan pixels');
assert.strictEqual(diag.orphans[4*16+4],1,'Orphan flag set at (4,4)');
assert.strictEqual(diag.doubleCount,2,'Should detect both mirrored L-corners');
assert.strictEqual(diag.doubles[1*16+1],1,'L-corner flag set at (1,1)');
assert.strictEqual(diag.totalTiles,2,'16x8 has two 8x8 tiles');
assert.strictEqual(diag.uniqueTiles,1,'Horizontally mirrored 8x8 tiles should deduplicate to 1');
assert.strictEqual(diag.reuseRate,0.5,'Reuse rate should be 50%');
assert.strictEqual(diag.overflowTiles,0,'3 colors <= 15 limit');
assert.strictEqual(diag.lumaRange,210,'Luma range 220 - 10 = 210');

// Tile overflow (>15 colors in a single 8x8 tile)
const pal16=Array.from({length:16},(_,i)=>[i*16,i*16,i*16]);
const overLabels=new Int32Array(8*8).fill(0);
for(let i=0;i<16;i++)overLabels[i]=i;
const overDiag=PixelQA.diagnose(overLabels,pal16,8,8);
assert.strictEqual(overDiag.overflowTiles,1,'16 colors in 8x8 tile must flag overflow');
assert.strictEqual(overDiag.maxColorsInTile,16);

console.log('qa-check passed.');
