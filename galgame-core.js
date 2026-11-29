(function(root){'use strict';
const names=['未指定','肌','髪','瞳'],lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const distance=(a,b)=>.2126*(a[0]-b[0])**2+.7152*(a[1]-b[1])**2+.0722*(a[2]-b[2])**2;
function allocate(rgba,w,h,roles,limit,budgets){
 if(budgets.some(v=>!Number.isInteger(v)||v<1)||budgets.reduce((s,v)=>s+v,0)>limit-1)throw Error('肌・髪・瞳の予約合計を色数上限−1以下にしてください。未指定部分にも1色以上を残します。');
 const groups=[[],[],[],[]];for(let i=0;i<w*h;i++)if(rgba[i*4+3]>=128)groups[roles[i]||0].push(i);
 const requested=[0,...budgets],palette=[],ramps=[[],[],[],[]],report=[];
 function colors(ids,count){if(!ids.length||!count)return [];const step=Math.max(1,Math.ceil(ids.length/20000)),samples=[];for(let j=0;j<ids.length;j+=step){const i=ids[j]*4;samples.push(rgba[i],rgba[i+1],rgba[i+2],255);}return PixelCore.quantize(new Uint8ClampedArray(samples),samples.length/4,1,count).palette;}
 function add(colors,role){for(const raw of colors){const c=raw.map(v=>Math.round(v/17)*17);let j=palette.findIndex(p=>p.every((v,k)=>v===c[k]));if(j<0){j=palette.length;palette.push(c);}if(!ramps[role].includes(j))ramps[role].push(j);}}
 for(let r=1;r<=3;r++){add(colors(groups[r],requested[r]),r);report.push({role:r,name:names[r],pixels:groups[r].length,requested:requested[r],actual:ramps[r].length});}
 const free=limit-palette.length;add(colors(groups[0].length?groups[0]:groups.flat(),free),0);
 return {palette,ramps,report,remaining:ramps[0].length};
}
function refine(rgba,w,h,allocation,baseline,roles,shades,protect){
 const palette=allocation.palette,p=palette.map(c=>c.map(v=>lin(v/255))),rgb=new Float32Array(w*h*3),out=baseline.slice(),journal=[];let accepted=0,rejected=0;
 const luma=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
 for(let i=0;i<baseline.length;i++)for(let k=0;k<3;k++)rgb[i*3+k]=lin(rgba[i*4+k]/255);
 const edge=new Float32Array(w*h);for(let i=0;i<baseline.length;i++){if(baseline[i]<0)continue;for(const j of [i%w?i-1:i,i%w<w-1?i+1:i,i>=w?i-w:i,i<w*(h-1)?i+w:i])edge[i]=Math.max(edge[i],baseline[j]<0?1:distance(rgb.subarray(i*3,i*3+3),rgb.subarray(j*3,j*3+3)));}
 const ramps=allocation.ramps.map(a=>a.slice().sort((a,b)=>luma(p[a])-luma(p[b])));
 for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){const groups=new Map();for(let dy=0;dy<16&&y+dy<h;dy++)for(let dx=0;dx<16&&x+dx<w;dx++){const i=(y+dy)*w+x+dx,r=roles[i]||0,s=shades[i]||0;if(baseline[i]<0||protect?.[i]||(!r&&!s))continue;const key=r*3+s;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);}
  for(const [key,ids]of groups){const role=Math.floor(key/3),shade=key%3,allowed=ramps[role].length?ramps[role]:p.map((_,j)=>j),hard=shade===2||role===3,index=new Map(ids.map((v,j)=>[v,j])),label=names[role]+(shade===2?'・硬い影':shade===1?'・柔らかい陰':'・素材の階調');
   function nearest(c){let best=allowed[0],score=Infinity;for(const j of allowed){const d=distance(c,p[j]);if(d<score){score=d;best=j;}}return best;}
   function candidate(mode){return ids.map(i=>{const c=rgb.subarray(i*3,i*3+3),solid=nearest(c);if((shade!==2&&edge[i]>.008)||(role===3&&luma(c)>.65))return baseline[i];if(mode==='solid')return solid;
    // High-contrast lines and bright eye accents retain the palette-only result.
    if((shade!==2&&edge[i]>.008)||(role===3&&luma(c)>.65))return baseline[i];
    let best=solid,bestCost=distance(c,p[solid]);for(let j=0;j<allowed.length-1;j++){const a=allowed[j],b=allowed[mode==='wide'?allowed.length-1:j+1],delta=p[b].map((v,k)=>v-p[a][k]),len=delta.reduce((s,v)=>s+v*v,0),t=len?Math.max(0,Math.min(1,delta.reduce((s,v,k)=>s+(c[k]-p[a][k])*v,0)/len)):0,m=p[a].map((v,k)=>v+delta[k]*t),cost=distance(c,m)+distance(p[a],p[b])*(mode==='wide'?.001:.008)*t*(1-t);if(cost<bestCost){bestCost=cost;const rank=DitherCore.ranks[(Math.floor(i/w)%4)*4+i%w%4];best=t>(rank+.5)/16?b:a;}}return best;});}
   function score(values){const original=[0,0,0],mean=[0,0,0];let detail=0,grain=0,rampError=0;for(let j=0;j<ids.length;j++){const i=ids[j],c=rgb.subarray(i*3,i*3+3),color=p[values[j]];for(let k=0;k<3;k++){original[k]+=c[k]/ids.length;mean[k]+=color[k]/ids.length;}detail+=distance(c,color)*(hard?2:edge[i]>.008?2:.025)/ids.length;if(!allowed.includes(values[j]))rampError+=.008/ids.length;const left=index.get(i-1);if(i%w&&left!==undefined)grain+=distance(color,p[values[left]])*(hard?.04:.006)/ids.length;}return distance(original,mean)+detail+grain+rampError;}
   for(const [mode,title]of [['wide','広い色対で階調を出す'],['smooth','隣接する色で柔らかくつなぐ'],['solid','単色で影・瞳をくっきり残す']]){const before=ids.map(i=>out[i]),to=candidate(mode);if(to.every((v,j)=>v===before[j]))continue;const s0=score(before),s1=score(to),adopt=s1<s0-1e-9;
    if(adopt){accepted++;ids.forEach((i,j)=>out[i]=to[j]);}else rejected++;
    journal.push({indices:ids,before,to,accepted:adopt,scoreBefore:s0,scoreAfter:s1,x,y,role,shade,mode,label,candidateLabel:title,reason:adopt?label+'の階調・輪郭・粒の総合誤差が減った':label+'の輪郭や粒への影響が改善を上回った'});
   }
  }
 }
 // Keep complete decision sequences for sampled regions: sampling individual edits would break rollback dependencies.
 const groups=new Map();for(const d of journal){const key=[d.x,d.y,d.role,d.shade].join();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d);}const all=[...groups.values()],chosen=new Set();for(const role of [1,2,3,0]){const a=all.filter(g=>g[0].role===role);for(let j=0;j<Math.min(5,a.length);j++)chosen.add(a[Math.floor(j*a.length/Math.min(5,a.length))]);}const trace=[...chosen].sort((a,b)=>a[0].role-b[0].role).flat();
 return {base:baseline,adaptive:out,palette,parts:roles,trace,accepted,rejected,decisionCount:journal.length,regions:all.length};
}
const api={allocate,refine,names};root.GalgameCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
