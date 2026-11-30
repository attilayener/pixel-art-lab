'use strict';
const HardwareCore=(()=>{
 const colorSpaces={
  full24:{id:'full24',label:'24-bit（制約なし）',bits:8},
  bgr555:{id:'bgr555',label:'15-bit BGR555（SFC / PS1 / Neo Geo）',bits:5},
  rgb444:{id:'rgb444',label:'12-bit RGB444（CPS-1・2 / PC-98）',bits:4},
  rgb333:{id:'rgb333',label:'9-bit RGB333（Mega Drive / PCE）',bits:3}
 };

 const blendModes={
  opaque:{id:'opaque',label:'通常不透明'},
  sfc_half:{id:'sfc_half',label:'SFC Color Math（50%半透明）'},
  md_shadow:{id:'md_shadow',label:'MD Shadow Mode（輝度半減）'},
  saturn_mesh:{id:'saturn_mesh',label:'Saturn VDP1 Mesh（市松1px透過）'},
  ps1_add:{id:'ps1_add',label:'PS1 STP 加算（B + F）'},
  ps1_sub:{id:'ps1_sub',label:'PS1 STP 減算（B - F）'},
  ps1_add25:{id:'ps1_add25',label:'PS1 STP 25%加算（B + 0.25F）'}
 };

 const presets={
  custom:{id:'custom',label:'カスタム',space:'full24',hueShift:'off',tileLimit:0,blend:'opaque'},
  sfc:{id:'sfc',label:'SFC（BGR555・8×8 15色）',space:'bgr555',hueShift:'weak',tileLimit:15,blend:'opaque'},
  md:{id:'md',label:'Mega Drive（RGB333・8×8 15色）',space:'rgb333',hueShift:'weak',tileLimit:15,blend:'opaque'},
  cps:{id:'cps',label:'CPS-1/2（RGB444・8×8 15色）',space:'rgb444',hueShift:'off',tileLimit:15,blend:'opaque'},
  saturn:{id:'saturn',label:'Sega Saturn（RGB555・Mesh確認）',space:'bgr555',hueShift:'off',tileLimit:0,blend:'saturn_mesh'},
  ps1:{id:'ps1',label:'PS1（RGB555・STP加算確認）',space:'bgr555',hueShift:'off',tileLimit:0,blend:'ps1_add'}
 };

 const clamp=v=>v<0?0:v>255?255:Math.round(v);

 function snapChannel(v,bits){
  if(bits>=8)return clamp(v);
  const max=(1<<bits)-1;
  const q=Math.round((v/255)*max);
  return Math.round((q/max)*255);
 }

 function snapColor(rgb,spaceId){
  const spec=colorSpaces[spaceId]||colorSpaces.full24;
  return [snapChannel(rgb[0],spec.bits),snapChannel(rgb[1],spec.bits),snapChannel(rgb[2],spec.bits)];
 }

 function rgbToHsl(r,g,b){
  r/=255;g/=255;b/=255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
  let h=0,s=0,l=(max+min)/2;
  if(d>0){
   s=l>0.5?d/(2-max-min):d/(max+min);
   if(max===r)h=((g-b)/d+(g<b?6:0))*60;
   else if(max===g)h=((b-r)/d+2)*60;
   else h=((r-g)/d+4)*60;
  }
  return [h,s,l];
 }

 function hslToRgb(h,s,l){
  h=((h%360)+360)%360;
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(((h/60)%2)-1)),m=l-c/2;
  let r=0,g=0,b=0;
  if(h<60){r=c;g=x;}
  else if(h<120){r=x;g=c;}
  else if(h<180){g=c;b=x;}
  else if(h<240){g=x;b=c;}
  else if(h<300){r=x;b=c;}
  else{r=c;b=x;}
  return [clamp((r+m)*255),clamp((g+m)*255),clamp((b+m)*255)];
 }

 function rotateHueToward(h,target,amount){
  let diff=((target-h+540)%360)-180;
  return ((h+diff*amount)%360+360)%360;
 }

 function transformPalette(palette,opts={}){
  const spaceId=opts.space||'full24';
  const shiftLevel=opts.hueShift||'off';
  const shiftFactor=shiftLevel==='weak'?0.14:shiftLevel==='standard'?0.26:shiftLevel==='strong'?0.40:0;
  const out=palette.map(rgb=>{
   let c=[rgb[0],rgb[1],rgb[2]];
   if(shiftFactor>0){
    const [h,s,l]=rgbToHsl(c[0],c[1],c[2]);
    // Protect near-achromatic colors (R40 exception)
    if(s>=0.08){
     let nh=h,ns=s;
     if(l>0.55){
      const weight=Math.min(1,(l-0.55)/0.35)*shiftFactor;
      nh=rotateHueToward(h,60,weight); // Warm highlight toward yellow
     }else if(l<0.45){
      const weight=Math.min(1,(0.45-l)/0.35)*shiftFactor;
      nh=rotateHueToward(h,245,weight); // Cool shadow toward blue-violet
      ns=Math.min(1,s*(1+weight*0.18));
     }
     c=hslToRgb(nh,ns,l);
    }
   }
   return snapColor(c,spaceId);
  });
  const uniqBefore=new Set(palette.map(p=>p.join(','))).size;
  const uniqAfter=new Set(out.map(p=>p.join(','))).size;
  return {
   palette:out,
   uniqueBefore:uniqBefore,
   uniqueAfter:uniqAfter,
   collapsedColors:Math.max(0,uniqBefore-uniqAfter)
  };
 }

 function colorDist2(a,b){
  const dr=a[0]-b[0],dg=a[1]-b[1],db=a[2]-b[2];
  return dr*dr*0.299+dg*dg*0.587+db*db*0.114;
 }

 function enforceTileLimit(labels,palette,w,h,maxColors,tileSize=8){
  const out=new Int32Array(labels);
  if(!maxColors||maxColors<=0)return {labels:out,overflowBefore:0,overflowAfter:0,changedPixels:0};
  const tilesX=Math.ceil(w/tileSize),tilesY=Math.ceil(h/tileSize);
  let overflowBefore=0,overflowAfter=0,changedPixels=0;
  for(let ty=0;ty<tilesY;ty++){
   for(let tx=0;tx<tilesX;tx++){
    const counts=new Map();
    for(let y=0;y<tileSize;y++){
     const gy=ty*tileSize+y;if(gy>=h)continue;
     for(let x=0;x<tileSize;x++){
      const gx=tx*tileSize+x;if(gx>=w)continue;
      const c=labels[gy*w+gx];if(c>=0)counts.set(c,(counts.get(c)||0)+1);
     }
    }
    if(counts.size<=maxColors)continue;
    overflowBefore++;
    // Deterministic ranking: higher frequency first, then lower palette index
    const kept=[...counts.entries()].sort((a,b)=>(b[1]-a[1])||(a[0]-b[0])).slice(0,maxColors).map(e=>e[0]);
    const keptSet=new Set(kept);
    const remap=new Map();
    for(const c of counts.keys()){
     if(keptSet.has(c))continue;
     let best=kept[0],bestD=Infinity;
     for(const k of kept){
      const d=colorDist2(palette[c],palette[k]);
      if(d<bestD){bestD=d;best=k;}
     }
     remap.set(c,best);
    }
    const afterSet=new Set();
    for(let y=0;y<tileSize;y++){
     const gy=ty*tileSize+y;if(gy>=h)continue;
     for(let x=0;x<tileSize;x++){
      const gx=tx*tileSize+x;if(gx>=w)continue;
      const idx=gy*w+gx,c=labels[idx];
      if(c<0)continue;
      if(remap.has(c)){out[idx]=remap.get(c);changedPixels++;}
      afterSet.add(out[idx]);
     }
    }
    if(afterSet.size>maxColors)overflowAfter++;
   }
  }
  return {labels:out,overflowBefore,overflowAfter,changedPixels};
 }

 function applyBlendPreview(rgba,w,h,mode,bgRgb=[48,55,63]){
  const out=new Uint8ClampedArray(rgba.length);
  for(let y=0;y<h;y++){
   for(let x=0;x<w;x++){
    const p=(y*w+x)*4;
    const a=rgba[p+3];
    if(a<128){
     if(mode==='opaque'){out[p]=out[p+1]=out[p+2]=0;out[p+3]=0;}
     else{out[p]=bgRgb[0];out[p+1]=bgRgb[1];out[p+2]=bgRgb[2];out[p+3]=255;}
     continue;
    }
    const fr=rgba[p],fg=rgba[p+1],fb=rgba[p+2];
    const br=bgRgb[0],bg=bgRgb[1],bb=bgRgb[2];
    if(mode==='opaque'){
     out[p]=fr;out[p+1]=fg;out[p+2]=fb;out[p+3]=255;
    }else if(mode==='sfc_half'){
     out[p]=clamp(0.5*br+0.5*fr);out[p+1]=clamp(0.5*bg+0.5*fg);out[p+2]=clamp(0.5*bb+0.5*fb);out[p+3]=255;
    }else if(mode==='md_shadow'){
     out[p]=clamp(fr*0.5);out[p+1]=clamp(fg*0.5);out[p+2]=clamp(fb*0.5);out[p+3]=255;
    }else if(mode==='saturn_mesh'){
     if((x+y)%2===0){out[p]=fr;out[p+1]=fg;out[p+2]=fb;out[p+3]=255;}
     else{out[p]=br;out[p+1]=bg;out[p+2]=bb;out[p+3]=255;}
    }else if(mode==='ps1_add'){
     out[p]=clamp(br+fr);out[p+1]=clamp(bg+fg);out[p+2]=clamp(bb+fb);out[p+3]=255;
    }else if(mode==='ps1_sub'){
     out[p]=clamp(br-fr);out[p+1]=clamp(bg-fg);out[p+2]=clamp(bb-fb);out[p+3]=255;
    }else if(mode==='ps1_add25'){
     out[p]=clamp(br+0.25*fr);out[p+1]=clamp(bg+0.25*fg);out[p+2]=clamp(bb+0.25*fb);out[p+3]=255;
    }else{
     out[p]=fr;out[p+1]=fg;out[p+2]=fb;out[p+3]=255;
    }
   }
  }
  return out;
 }

 function run(labels,palette,w,h,opts={}){
  const palRes=transformPalette(palette,opts);
  const tileRes=enforceTileLimit(labels,palRes.palette,w,h,opts.tileLimit||0,opts.tileSize||8);
  let colorChangedPixels=0;
  for(let i=0;i<labels.length;i++){
   const a=labels[i],b=tileRes.labels[i];
   if(a<0||b<0)continue;
   const c1=palette[a],c2=palRes.palette[b];
   if(c1[0]!==c2[0]||c1[1]!==c2[1]||c1[2]!==c2[2])colorChangedPixels++;
  }
  return {
   labels:tileRes.labels,
   palette:palRes.palette,
   report:{
    space:opts.space||'full24',
    hueShift:opts.hueShift||'off',
    tileLimit:opts.tileLimit||0,
    uniqueBefore:palRes.uniqueBefore,
    uniqueAfter:palRes.uniqueAfter,
    collapsedColors:palRes.collapsedColors,
    overflowBefore:tileRes.overflowBefore,
    overflowAfter:tileRes.overflowAfter,
    tileRemappedPixels:tileRes.changedPixels,
    colorChangedPixels
   }
  };
 }

 return {colorSpaces,blendModes,presets,snapChannel,snapColor,transformPalette,enforceTileLimit,applyBlendPreview,run};
})();
if(typeof module==='object')module.exports=HardwareCore;
