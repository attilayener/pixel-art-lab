'use strict';
const assert=require('assert');
const PixelCore=require('./core.js');
const PixelQA=require('./qa-core.js');
const HardwareCore=require('./hardware-core.js');
const ShowcaseCore=require('./showcase-core.js');

const deps={PixelCore,PixelQA,HardwareCore};
const w=16,h=16;
const pal=[[18,22,30],[120,140,180],[220,170,150],[245,235,210]];
const base=new Int32Array(w*h).fill(1);
const final=new Int32Array(base);
final[0]=0;final[1]=2;final[17]=3;final[w*h-1]=-1;

// 1. Digest slides (7 steps covering base -> diff -> final -> QA gray -> QA sil -> hw -> crt)
const digest=ShowcaseCore.buildDigestSlides(base,final,pal,w,h,deps,{space:'bgr555',hueShift:'weak',tileLimit:15});
assert.strictEqual(digest.length,7,'Digest should produce 7 slides');
for(const s of digest){
 assert.strictEqual(s.rgba.length,w*h*4,'Slide RGBA length matches');
 assert(s.stage&&s.text&&s.badge,'Slide metadata present');
}
assert.strictEqual(digest[6].scanlines,true,'Final digest slide enables scanlines');
assert(Math.abs(digest[6].parScaleX-8/7)<1e-9,'Final digest slide uses SFC 8:7 PAR');

// 2. Hardware reel slides (6 platforms: Original / SFC / MD / CPS / Saturn / PS1)
const reel=ShowcaseCore.buildHardwareReelSlides(final,pal,w,h,deps);
assert.strictEqual(reel.length,6,'Hardware reel should cover 6 views');
assert.strictEqual(reel[0].parScaleX,1,'Original is 1:1');
assert(Math.abs(reel[1].parScaleX-8/7)<1e-9,'SFC is 8:7');
assert(Math.abs(reel[3].parScaleX-7/9)<1e-9,'CPS is 7:9');
assert.strictEqual(reel[4].rgba[3],255,'Saturn mesh blends against test background');

// 3. Hardware finish tail for full_hw mode
const tail=ShowcaseCore.buildHardwareFinishTail(final,pal,w,h,deps,{space:'rgb333',hueShift:'standard',tileLimit:15,ntsc:true,parScaleX:1});
assert.strictEqual(tail.length,3,'Finish tail should have 3 steps');
assert.strictEqual(tail[2].scanlines,true,'Final tail step enables scanlines');

console.log('showcase-check passed.');
