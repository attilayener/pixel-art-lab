'use strict';
const ShowcaseCore=(()=>{
 const modes={
  full:{id:'full',label:'解説フル版（全工程リプレイ）',durationHint:'工程数に応じて自動'},
  full_hw:{id:'full_hw',label:'解説フル版＋ハードウェア仕上げ',durationHint:'全工程＋ハード仕上げ'},
  digest:{id:'digest',label:'短尺プロセス・ダイジェスト（約12秒）',durationHint:'6ステップ要約'},
  hardware_reel:{id:'hardware_reel',label:'レトロハード横断ショーケース（SFC/MD/CPS/SS/PS1）',durationHint:'6機種比較'}
 };

 function rgbaToCanvasData(labels,palette,core){
  return core.rgba(labels,palette);
 }

 function buildDigestSlides(baseLabels,finalLabels,palette,w,h,deps,hwOpts={}){
  const {PixelCore,PixelQA,HardwareCore}=deps;
  const baseRgba=rgbaToCanvasData(baseLabels,palette,PixelCore);
  const finalRgba=rgbaToCanvasData(finalLabels,palette,PixelCore);
  const changedCount=finalLabels.reduce((n,v,i)=>n+(v!==baseLabels[i]?1:0),0);

  // Highlight diff slide
  const diffRgba=new Uint8ClampedArray(finalRgba);
  for(let i=0;i<finalLabels.length;i++){
   if(finalLabels[i]!==baseLabels[i]){const p=i*4;diffRgba[p]=255;diffRgba[p+1]=91;diffRgba[p+2]=157;diffRgba[p+3]=255;}
  }

  const grayRgba=PixelQA.renderQaView(finalRgba,w,h,'grayscale');
  const silRgba=PixelQA.renderQaView(finalRgba,w,h,'silhouette');
  const diag=PixelQA.diagnose(finalLabels,palette,w,h);

  const space=hwOpts.space&&hwOpts.space!=='full24'?hwOpts.space:'bgr555';
  const hueShift=hwOpts.hueShift&&hwOpts.hueShift!=='off'?hwOpts.hueShift:'weak';
  const tileLimit=hwOpts.tileLimit>0?hwOpts.tileLimit:15;
  const hwRes=HardwareCore.run(finalLabels,palette,w,h,{space,hueShift,tileLimit});
  const hwRgba=rgbaToCanvasData(hwRes.labels,hwRes.palette,PixelCore);
  const crtRgba=PixelQA.applyCrtEffects(hwRgba,w,h,{ntsc:true,bloom:true});

  return [
   {
    id:'digest-base',stage:'STEP 1 / 縮小・減色（基準）',
    text:`元絵から ${w}×${h}px・${palette.length}色の共通パレットへ縮小・減色`,
    badge:`${w}×${h}px | ${palette.length}色 | PAR 1:1`,
    rgba:baseRgba,palette,parScaleX:1,scanlines:false,durationMs:1800
   },
   {
    id:'digest-diff',stage:'STEP 2 / 候補比較と形・色面の整理',
    text:`局所候補を比較し ${changedCount}ドットを整理（ピンクが変更箇所）`,
    badge:`変更 ${changedCount}px | ルール評価`,
    rgba:diffRgba,palette,parScaleX:1,scanlines:false,durationMs:1700
   },
   {
    id:'digest-final',stage:'STEP 3 / 整理後の完成ドット絵',
    text:`細部・輪郭・色面を整えた完成状態（明度幅 ${diag.lumaRange}）`,
    badge:`${w}×${h}px | 8×8タイル ${diag.uniqueTiles}/${diag.totalTiles}`,
    rgba:finalRgba,palette,parScaleX:1,scanlines:false,durationMs:1900
   },
   {
    id:'digest-qa-gray',stage:'STEP 4 / 視認性QA：グレースケール＆シルエット',
    text:`明度差（${diag.lumaMin}–${diag.lumaMax}）と外形シルエットの可読性を検査（R37）`,
    badge:'R37 視認性QA | 明度分離',
    rgba:grayRgba,palette,parScaleX:1,scanlines:false,durationMs:1500
   },
   {
    id:'digest-qa-sil',stage:'STEP 4b / 視認性QA：単色シルエット',
    text:`単色シルエットでポーズ・頭身・特徴の伝わりやすさを確認（R37）`,
    badge:'R37 視認性QA | シルエット',
    rgba:silRgba,palette,parScaleX:1,scanlines:false,durationMs:1400
   },
   {
    id:'digest-hw',stage:'STEP 5 / ハードウェア制約＆色相シフト',
    text:`${HardwareCore.colorSpaces[space].label}・色相シフト・8×8 ${tileLimit}色制限（潰れ ${hwRes.report.collapsedColors}色）`,
    badge:`${space.toUpperCase()} | 8×8 ${tileLimit}色 | R33/R34/R40`,
    rgba:hwRgba,palette:hwRes.palette,parScaleX:1,scanlines:false,durationMs:2000
   },
   {
    id:'digest-crt',stage:'STEP 6 / ブラウン管（CRT）実機風プレビュー',
    text:'PAR 8:7・NTSC横滲み・蛍光体発光膨張・走査線で当時の見え方を再現（R35/R36）',
    badge:'PAR 8:7 | NTSC横滲み | 走査線',
    rgba:crtRgba,palette:hwRes.palette,parScaleX:8/7,scanlines:true,durationMs:2400
   }
  ];
 }

 function buildHardwareReelSlides(finalLabels,palette,w,h,deps){
  const {PixelCore,PixelQA,HardwareCore}=deps;
  const origRgba=rgbaToCanvasData(finalLabels,palette,PixelCore);

  const sfcRes=HardwareCore.run(finalLabels,palette,w,h,{space:'bgr555',hueShift:'weak',tileLimit:15});
  const sfcRgba=PixelQA.applyCrtEffects(rgbaToCanvasData(sfcRes.labels,sfcRes.palette,PixelCore),w,h,{ntsc:false,bloom:true});

  const mdRes=HardwareCore.run(finalLabels,palette,w,h,{space:'rgb333',hueShift:'weak',tileLimit:15});
  const mdRgba=PixelQA.applyCrtEffects(rgbaToCanvasData(mdRes.labels,mdRes.palette,PixelCore),w,h,{ntsc:true,bloom:false});

  const cpsRes=HardwareCore.run(finalLabels,palette,w,h,{space:'rgb444',hueShift:'off',tileLimit:15});
  const cpsRgba=rgbaToCanvasData(cpsRes.labels,cpsRes.palette,PixelCore);

  const satRes=HardwareCore.run(finalLabels,palette,w,h,{space:'bgr555',hueShift:'off',tileLimit:0});
  const satRgba=HardwareCore.applyBlendPreview(rgbaToCanvasData(satRes.labels,satRes.palette,PixelCore),w,h,'saturn_mesh',[28,36,46]);

  const ps1Res=HardwareCore.run(finalLabels,palette,w,h,{space:'bgr555',hueShift:'off',tileLimit:0});
  const ps1Rgba=HardwareCore.applyBlendPreview(rgbaToCanvasData(ps1Res.labels,ps1Res.palette,PixelCore),w,h,'sfc_half',[28,36,46]);

  return [
   {
    id:'reel-orig',stage:'01 / ORIGINAL（24-bit 完成ドット絵）',
    text:`基準出力：${w}×${h}px・${palette.length}色（正方形ピクセル PAR 1:1）`,
    badge:`24-bit | ${palette.length}色 | PAR 1:1`,
    rgba:origRgba,palette,parScaleX:1,scanlines:false,durationMs:2000
   },
   {
    id:'reel-sfc',stage:'02 / Super Famicom（SNES）',
    text:`15-bit BGR555・色相シフト・8×8 15色制限・横長PAR 8:7（実色 ${sfcRes.report.uniqueAfter}色）`,
    badge:'SFC | BGR555 | PAR 8:7 | 走査線',
    rgba:sfcRgba,palette:sfcRes.palette,parScaleX:8/7,scanlines:true,durationMs:2400
   },
   {
    id:'reel-md',stage:'03 / Mega Drive（Genesis）',
    text:`9-bit RGB333・8×8 15色制限・NTSCコンポジット横滲み（実色 ${mdRes.report.uniqueAfter}色）`,
    badge:'MD | RGB333 | NTSC滲み | 走査線',
    rgba:mdRgba,palette:mdRes.palette,parScaleX:1,scanlines:true,durationMs:2400
   },
   {
    id:'reel-cps',stage:'04 / Capcom CPS-1 / CPS-2',
    text:`12-bit RGB444・8×8 15色制限・384×224由来の縦長PAR 7:9（実色 ${cpsRes.report.uniqueAfter}色）`,
    badge:'CPS | RGB444 | PAR 7:9 | 走査線',
    rgba:cpsRgba,palette:cpsRes.palette,parScaleX:7/9,scanlines:true,durationMs:2400
   },
   {
    id:'reel-saturn',stage:'05 / Sega Saturn（VDP1 Mesh透過）',
    text:'15-bit RGB555＋VDP1固有の市松1px透過（Mesh Mode）プレビュー',
    badge:'Saturn | RGB555 | VDP1 Mesh',
    rgba:satRgba,palette:satRes.palette,parScaleX:1,scanlines:true,durationMs:2200
   },
   {
    id:'reel-ps1',stage:'06 / PlayStation 1（PS1 半透明合成）',
    text:'15-bit RGB555＋STP半透明（50%合成）による32bit世代の2D表現プレビュー',
    badge:'PS1 | RGB555 | STP 50%合成',
    rgba:ps1Rgba,palette:ps1Res.palette,parScaleX:1,scanlines:true,durationMs:2400
   }
  ];
 }

 function buildHardwareFinishTail(finalLabels,palette,w,h,deps,hwOpts={}){
  const {PixelCore,PixelQA,HardwareCore}=deps;
  const space=hwOpts.space&&hwOpts.space!=='full24'?hwOpts.space:'bgr555';
  const hueShift=hwOpts.hueShift||'weak';
  const tileLimit=hwOpts.tileLimit>0?hwOpts.tileLimit:15;
  const parScaleX=hwOpts.parScaleX||8/7;

  const snapRes=HardwareCore.run(finalLabels,palette,w,h,{space,hueShift:'off',tileLimit:0});
  const shiftRes=HardwareCore.run(finalLabels,palette,w,h,{space,hueShift,tileLimit});
  const shiftRgba=rgbaToCanvasData(shiftRes.labels,shiftRes.palette,PixelCore);
  const crtRgba=PixelQA.applyCrtEffects(shiftRgba,w,h,{ntsc:!!hwOpts.ntsc,bloom:true});

  return [
   {
    id:'tail-snap',stage:'FINISH 1 / ハードウェア色空間スナップ',
    text:`${HardwareCore.colorSpaces[space].label} へ量子化（実色 ${snapRes.report.uniqueBefore} → ${snapRes.report.uniqueAfter}色）`,
    badge:`R33 | ${space.toUpperCase()}`,
    rgba:rgbaToCanvasData(snapRes.labels,snapRes.palette,PixelCore),palette:snapRes.palette,parScaleX:1,scanlines:false,durationMs:1800
   },
   {
    id:'tail-hw',stage:'FINISH 2 / 色相シフト＆8×8タイル制約',
    text:`色相シフト（${hueShift}）・8×8 ${tileLimit}色制限（リマップ ${shiftRes.report.tileRemappedPixels}px）`,
    badge:`R34/R40 | 8×8 ${tileLimit}色`,
    rgba:shiftRgba,palette:shiftRes.palette,parScaleX:1,scanlines:false,durationMs:1900
   },
   {
    id:'tail-crt',stage:'FINISH 3 / 実機CRT表示プレビュー',
    text:'PAR補正・発光膨張・走査線で実機表示の仕上がりを確認（原寸PNG非改変）',
    badge:`R35/R36 | CRT仕上げ`,
    rgba:crtRgba,palette:shiftRes.palette,parScaleX,scanlines:true,durationMs:2400
   }
  ];
 }

 return {modes,buildDigestSlides,buildHardwareReelSlides,buildHardwareFinishTail};
})();
if(typeof module==='object')module.exports=ShowcaseCore;
