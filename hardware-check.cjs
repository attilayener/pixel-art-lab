'use strict';
const assert=require('assert');
const HardwareCore=require('./hardware-core.js');

// 1. Hardware color space quantization (R33)
assert.strictEqual(HardwareCore.snapChannel(255,5),255);
assert.strictEqual(HardwareCore.snapChannel(0,5),0);
assert.strictEqual(HardwareCore.snapChannel(128,3),146,'RGB333 snaps 128 to 4/7*255=146');
assert.strictEqual(HardwareCore.snapChannel(128,4),136,'RGB444 snaps 128 to 8/15*255=136');

// Collapse detection on close colors under RGB333
const closePal=[[10,10,10],[14,12,11],[240,240,240]];
const snapped=HardwareCore.transformPalette(closePal,{space:'rgb333',hueShift:'off'});
assert.strictEqual(snapped.uniqueBefore,3);
assert.strictEqual(snapped.uniqueAfter,2,'Two very close dark colors should collapse under RGB333');
assert.strictEqual(snapped.collapsedColors,1);

// 2. Hue shifting (R40): protects achromatic grays, shifts warm highlight & cool shadow deterministically
const rampPal=[
 [128,128,128], // neutral gray -> must be protected!
 [210,130,130], // light red/pink -> highlight should shift warmer (more green toward yellow)
 [80,40,40]     // dark red -> shadow should shift cooler (more blue toward violet)
];
const shifted1=HardwareCore.transformPalette(rampPal,{space:'full24',hueShift:'standard'});
const shifted2=HardwareCore.transformPalette(rampPal,{space:'full24',hueShift:'standard'});
assert.deepStrictEqual(shifted1,shifted2,'Hue shift must be deterministic');
assert.deepStrictEqual(shifted1.palette[0],[128,128,128],'Achromatic gray must stay untouched');
assert(shifted1.palette[1][1]>rampPal[1][1],'Light red highlight should shift warmer toward yellow (G increases)');
assert(shifted1.palette[2][2]>rampPal[2][2],'Dark red shadow should shift cooler toward blue-violet (B increases)');

// 3. 8x8 tile sub-palette limit (R34)
const pal16=Array.from({length:16},(_,i)=>[i*16,i*16,i*16]);
const labels=new Int32Array(8*8).fill(0);
for(let i=0;i<16;i++)labels[i]=i; // 16 distinct colors in one 8x8 tile
labels[63]=-1; // transparent pixel
const tileRes=HardwareCore.enforceTileLimit(labels,pal16,8,8,15,8);
assert.strictEqual(tileRes.overflowBefore,1);
assert.strictEqual(tileRes.overflowAfter,0,'Tile must fit within 15 colors after remap');
assert.strictEqual(tileRes.labels[63],-1,'Transparent pixel must remain -1');
assert(tileRes.changedPixels>=1,'At least one pixel should be remapped');

// 4. Hardware blend preview modes (R41)
const fg=new Uint8ClampedArray([200,100,50,255, 200,100,50,255]); // 2x1 opaque
const bg=[40,60,80];
const sfc=HardwareCore.applyBlendPreview(fg,2,1,'sfc_half',bg);
assert.deepStrictEqual([sfc[0],sfc[1],sfc[2]],[120,80,65],'SFC 50% blend exact');
const md=HardwareCore.applyBlendPreview(fg,2,1,'md_shadow',bg);
assert.deepStrictEqual([md[0],md[1],md[2]],[100,50,25],'MD Shadow halves brightness');
const sat=HardwareCore.applyBlendPreview(fg,2,1,'saturn_mesh',bg);
assert.deepStrictEqual([sat[0],sat[1],sat[2]],[200,100,50],'Saturn mesh even pixel = fg');
assert.deepStrictEqual([sat[4],sat[5],sat[6]],[40,60,80],'Saturn mesh odd pixel = bg');
const psAdd=HardwareCore.applyBlendPreview(fg,2,1,'ps1_add',bg);
assert.deepStrictEqual([psAdd[0],psAdd[1],psAdd[2]],[240,160,130],'PS1 B+F exact');
const psSub=HardwareCore.applyBlendPreview(fg,2,1,'ps1_sub',bg);
assert.deepStrictEqual([psSub[0],psSub[1],psSub[2]],[0,0,30],'PS1 B-F clamped at 0');
const ps25=HardwareCore.applyBlendPreview(fg,2,1,'ps1_add25',bg);
assert.deepStrictEqual([ps25[0],ps25[1],ps25[2]],[90,85,93],'PS1 B+0.25F exact');

// 5. Full run integration
const full=HardwareCore.run(labels,pal16,8,8,{space:'bgr555',hueShift:'weak',tileLimit:15});
assert.strictEqual(full.report.overflowAfter,0);
assert.strictEqual(full.palette.length,16);

console.log('hardware-check passed.');
