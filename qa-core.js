'use strict';
const PixelQA=(()=>{
 const parPresets={
  square:{id:'square',label:'1:1 正方形',scaleX:1,note:'現代液晶・MD H40・Neo Geo寄り'},
  sfc:{id:'sfc',label:'8:7 SFC横長',scaleX:8/7,note:'SFC 256×224 / MD H32（4:3 CRT相当）'},
  cps:{id:'cps',label:'7:9 CPS縦長',scaleX:7/9,note:'CPS-1/2 384×224（4:3 CRT相当）'}
 };
 const bgPresets={
  checker:{id:'checker',label:'市松（標準）',css:''},
  dark:{id:'dark',label:'暗背景',css:'#161a20'},
  mid:{id:'mid',label:'中間背景',css:'#7f858d'},
  light:{id:'light',label:'明背景',css:'#e6ebf0'}
 };
 const luma=(r,g,b)=>0.299*r+0.587*g+0.114*b;
 const clamp=v=>v<0?0:v>255?255:Math.round(v);

 function applyCrtEffects(rgba,w,h,opts={}){
  const out=new Uint8ClampedArray(rgba);
  const ntsc=!!opts.ntsc,bloom=!!opts.bloom;
  if(!ntsc&&!bloom)return out;
  if(ntsc){
   // Lightweight horizontal YIQ chroma bleed (preserves alpha, deterministic)
   const yBuf=new Float32Array(w*h),iBuf=new Float32Array(w*h),qBuf=new Float32Array(w*h);
   for(let idx=0;idx<w*h;idx++){
    const p=idx*4;if(rgba[p+3]<128)continue;
    const r=rgba[p],g=rgba[p+1],b=rgba[p+2];
    yBuf[idx]=0.299*r+0.587*g+0.114*b;
    iBuf[idx]=0.596*r-0.274*g-0.322*b;
    qBuf[idx]=0.211*r-0.523*g+0.312*b;
   }
   for(let y=0;y<h;y++){
    const row=y*w;
    for(let x=0;x<w;x++){
     const idx=row+x,p=idx*4;
     if(rgba[p+3]<128)continue;
     let ySum=0,iSum=0,qSum=0,wY=0,wC=0;
     for(let dx=-1;dx<=1;dx++){
      const nx=x+dx;if(nx<0||nx>=w)continue;
      const nIdx=row+nx;if(rgba[nIdx*4+3]<128)continue;
      const wy=dx===0?0.72:0.14;
      const wc=dx===0?0.42:0.29;
      ySum+=yBuf[nIdx]*wy;wY+=wy;
      iSum+=iBuf[nIdx]*wc;qSum+=qBuf[nIdx]*wc;wC+=wc;
     }
     const Y=ySum/wY,I=iSum/wC,Q=qSum/wC;
     out[p]=clamp(Y+0.956*I+0.621*Q);
     out[p+1]=clamp(Y-0.272*I-0.647*Q);
     out[p+2]=clamp(Y-1.106*I+1.703*Q);
    }
   }
  }
  if(bloom){
   const src=new Uint8ClampedArray(out);
   for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
     const p=(y*w+x)*4;if(src[p+3]<128)continue;
     const lum=luma(src[p],src[p+1],src[p+2]);
     if(lum<195)continue;
     const strength=(lum-195)/60*0.28;
     for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;
      const np=(ny*w+nx)*4;if(src[np+3]<128)continue;
      out[np]=clamp(out[np]+(src[p]-out[np])*strength);
      out[np+1]=clamp(out[np+1]+(src[p+1]-out[np+1])*strength);
      out[np+2]=clamp(out[np+2]+(src[p+2]-out[np+2])*strength);
     }
    }
   }
  }
  return out;
 }

 function renderQaView(rgba,w,h,mode){
  const out=new Uint8ClampedArray(rgba);
  if(mode==='grayscale'){
   for(let i=0;i<w*h;i++){
    const p=i*4;if(out[p+3]<128)continue;
    const g=clamp(luma(out[p],out[p+1],out[p+2]));
    out[p]=out[p+1]=out[p+2]=g;
   }
  }else if(mode==='silhouette'){
   for(let i=0;i<w*h;i++){
    const p=i*4;if(out[p+3]<128)continue;
    out[p]=230;out[p+1]=240;out[p+2]=250;out[p+3]=255;
   }
  }
  return out;
 }

 function canonicalTileKey(labels,w,h,tx,ty,size){
  const forms=[[],[],[],[]];
  for(let y=0;y<size;y++){
   for(let x=0;x<size;x++){
    const gx=tx+x,gy=ty+y;
    const v=(gx<w&&gy<h)?labels[gy*w+gx]:-1;
    forms[0].push(v);
   }
  }
  for(let y=0;y<size;y++){
   for(let x=0;x<size;x++){
    forms[1].push(forms[0][y*size+(size-1-x)]);
    forms[2].push(forms[0][(size-1-y)*size+x]);
    forms[3].push(forms[0][(size-1-y)*size+(size-1-x)]);
   }
  }
  let best=forms[0].join(',');
  for(let k=1;k<4;k++){const s=forms[k].join(',');if(s<best)best=s;}
  return best;
 }

 function diagnose(labels,palette,w,h,opts={}){
  const n=w*h,orphans=new Uint8Array(n),doubles=new Uint8Array(n),tileOverflow=new Uint8Array(n);
  let orphanCount=0,doubleCount=0,minL=255,maxL=0,opaqueCount=0;
  const lumas=new Float32Array(n).fill(-1);
  for(let i=0;i<n;i++){
   const c=labels[i];if(c<0)continue;
   const rgb=palette[c];if(!rgb)continue;
   const lv=luma(rgb[0],rgb[1],rgb[2]);
   lumas[i]=lv;opaqueCount++;
   if(lv<minL)minL=lv;
   if(lv>maxL)maxL=lv;
  }
  // 1. Orphan pixel candidates (R38): 4-neighbor same-color count === 0 and notable luminance contrast
  const orphanDelta=opts.orphanDelta??30;
  for(let y=0;y<h;y++){
   for(let x=0;x<w;x++){
    const i=y*w+x,c=labels[i];if(c<0)continue;
    let same4=0;
    if(x>0&&labels[i-1]===c)same4++;
    if(x+1<w&&labels[i+1]===c)same4++;
    if(y>0&&labels[i-w]===c)same4++;
    if(y+1<h&&labels[i+w]===c)same4++;
    if(same4>0)continue;
    let sumL=0,cnt=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     if(!dx&&!dy)continue;
     const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;
     const nl=lumas[ny*w+nx];if(nl>=0){sumL+=nl;cnt++;}
    }
    if(cnt>=3&&Math.abs(lumas[i]-sumL/cnt)>=orphanDelta){orphans[i]=1;orphanCount++;}
   }
  }
  // 2. L-clumping / doubles on dark 1px contours (R38): dark pixel forming a 2x2 L-corner
  const darkCut=opaqueCount?minL+(maxL-minL)*0.3:64;
  const isDark=new Uint8Array(n);
  for(let i=0;i<n;i++)if(lumas[i]>=0&&lumas[i]<=darkCut)isDark[i]=1;
  for(let y=0;y<h-1;y++){
   for(let x=0;x<w-1;x++){
    const i00=y*w+x,i10=i00+1,i01=i00+w,i11=i01+1;
    const sum=isDark[i00]+isDark[i10]+isDark[i01]+isDark[i11];
    if(sum!==3)continue;
    const corner=!isDark[i00]?i11:!isDark[i10]?i01:!isDark[i01]?i10:i00;
    if(!doubles[corner]){doubles[corner]=1;doubleCount++;}
   }
  }
  // 3. 8x8 tile color count & flip-invariant reuse (R34, R42)
  const tileSize=opts.tileSize||8,maxTileColors=opts.maxTileColors||15;
  const tilesX=Math.ceil(w/tileSize),tilesY=Math.ceil(h/tileSize),totalTiles=tilesX*tilesY;
  const seenTiles=new Set();
  let overflowTiles=0,maxColorsInTile=0;
  for(let ty=0;ty<tilesY;ty++){
   for(let tx=0;tx<tilesX;tx++){
    const colors=new Set();
    for(let y=0;y<tileSize;y++){
     const gy=ty*tileSize+y;if(gy>=h)continue;
     for(let x=0;x<tileSize;x++){
      const gx=tx*tileSize+x;if(gx>=w)continue;
      const c=labels[gy*w+gx];if(c>=0)colors.add(c);
     }
    }
    if(colors.size>maxColorsInTile)maxColorsInTile=colors.size;
    if(colors.size>maxTileColors){
     overflowTiles++;
     for(let y=0;y<tileSize;y++){
      const gy=ty*tileSize+y;if(gy>=h)continue;
      for(let x=0;x<tileSize;x++){
       const gx=tx*tileSize+x;if(gx>=w)continue;
       tileOverflow[gy*w+gx]=1;
      }
     }
    }
    seenTiles.add(canonicalTileKey(labels,w,h,tx*tileSize,ty*tileSize,tileSize));
   }
  }
  const uniqueTiles=seenTiles.size;
  const reuseRate=totalTiles>0?(totalTiles-uniqueTiles)/totalTiles:0;
  return {
   orphans,orphanCount,
   doubles,doubleCount,
   tileOverflow,overflowTiles,maxColorsInTile,totalTiles,uniqueTiles,reuseRate,
   lumaMin:opaqueCount?Math.round(minL):0,
   lumaMax:opaqueCount?Math.round(maxL):0,
   lumaRange:opaqueCount?Math.round(maxL-minL):0
  };
 }

 function overlayHeatmap(rgba,w,h,diag,mode){
  const out=new Uint8ClampedArray(rgba);
  const mask=mode==='orphans'?diag.orphans:mode==='doubles'?diag.doubles:mode==='tileOverflow'?diag.tileOverflow:null;
  if(!mask)return out;
  const col=mode==='orphans'?[255,210,48]:mode==='doubles'?[255,96,128]:[255,120,40];
  for(let i=0;i<w*h;i++){
   if(!mask[i])continue;
   const p=i*4;
   out[p]=col[0];out[p+1]=col[1];out[p+2]=col[2];out[p+3]=255;
  }
  return out;
 }

 return {parPresets,bgPresets,applyCrtEffects,renderQaView,diagnose,overlayHeatmap};
})();
if(typeof module==='object')module.exports=PixelQA;
