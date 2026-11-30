(function(root){'use strict';
const names=['自動','線','光','陰','色差'];
const luma=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
const dist=(a,b)=>a.reduce((s,v,k)=>s+(v-b[k])**2/3,0)/65025;
function raster(strokes,w,h){
 const mode=new Uint8Array(w*h),fixed=new Uint8Array(w*h),protect=new Uint8Array(w*h);
 for(const s of strokes)for(const p of s.points)for(let y=Math.max(0,Math.floor((p.y-s.radius)*h));y<Math.min(h,Math.ceil((p.y+s.radius)*h));y++)for(let x=Math.max(0,Math.floor((p.x-s.radius)*w));x<Math.min(w,Math.ceil((p.x+s.radius)*w));x++){
  if(((x+.5)/w-p.x)**2+((y+.5)/h-p.y)**2>s.radius**2)continue;
  const i=y*w+x;if(s.tool==='protect')protect[i]=1;else if(s.tool==='unprotect')protect[i]=0;else if(s.tool==='erase'){mode[i]=0;fixed[i]=0;}else if(!fixed[i]||s.fixed){mode[i]=+s.tool;fixed[i]=s.fixed?1:0;}
 }
 return {mode,fixed,protect};
}
function run(base,palette,w,h,options={},maps={},blocked=new Uint8Array(w*h),roles=new Uint8Array(w*h)){
 const out=new Int16Array(base),history=[],failures=[],lum=palette.map(luma),n=base.length;
 const report={accepted:0,rejected:0,edges:0,protected:0,noBoundary:0,unsatisfied:0,lightMismatch:0,changed:0};
 const result=()=>({base:new Int16Array(base),adaptive:out,history,failures,report});
 if(!options.enabled)return result();
 const near=i=>{const x=i%w,y=Math.floor(i/w);return [x?i-1:-1,x<w-1?i+1:-1,y?i-w:-1,y<h-1?i+w:-1].filter(j=>j>=0);};
 const edge=new Uint8Array(n),outer=new Uint8Array(n),directions=new Float32Array(n*2),darkLine=new Uint8Array(n),inside=new Int16Array(n).fill(-1);
 // Estimate boundaries from the supplied image; no claim of semantic or 3D segmentation.
 for(let i=0;i<n;i++)if(base[i]>=0){
  const ns=near(i),opaque=ns.filter(j=>base[j]>=0),x=i%w,y=Math.floor(i/w);let nx=0,ny=0;
  for(const j of ns)if(base[j]<0){nx+=j%w-x;ny+=Math.floor(j/w)-y;}
  if(!x)nx--;if(x===w-1)nx++;if(!y)ny--;if(y===h-1)ny++;
  outer[i]=opaque.length<ns.length||ns.length<4?1:0;
  let contrast=0,best=i;
  for(const j of opaque){const d=dist(palette[base[i]],palette[base[j]]);if(d>contrast){contrast=d;best=j;}}
  edge[i]=outer[i]||contrast>.012?1:0;inside[i]=best;
  const brighter=opaque.filter(j=>lum[base[j]]>lum[base[i]]+12);
  darkLine[i]=brighter.length>=(outer[i]?1:2)&&opaque.every(j=>lum[base[j]]>=lum[base[i]]-8)?1:0;
  if(!outer[i]&&best!==i){nx=x-best%w;ny=y-Math.floor(best/w);}
  const len=Math.hypot(nx,ny)||1;directions[i*2]=nx/len;directions[i*2+1]=ny/len;
 }
 const strength=options.strength==='gentle'?.65:1;
 const backgrounds=options.background==='fixed'?[options.bgColor||[128,128,128]]:[[24,24,24],[128,128,128],[235,235,235],[55,95,150]];
 const chooseMode=i=>{
  if(maps.mode?.[i])return maps.mode[i];
  if(options.policy==='soft')return darkLine[i]?4:0;
  if(options.policy==='blend')return darkLine[i]||outer[i]?4:0;
  if(outer[i]||darkLine[i])return 1;
  return 0;
 };
 const light=options.rim&&options.light!==null&&options.light!==undefined?[Math.cos(options.light),Math.sin(options.light)]:null;
 for(let i=0;i<n;i++){
  if(base[i]<0)continue;
  const explicit=maps.mode?.[i]||0,locked=maps.fixed?.[i]||0;
  if(!edge[i]){if(explicit)report.noBoundary++;continue;}
  report.edges++;
  if(blocked[i]||maps.protect?.[i]){report.protected++;continue;}
  let mode=chooseMode(i),alignment=light?directions[i*2]*light[0]+directions[i*2+1]*light[1]:0;
  if(!explicit&&light&&outer[i]&&alignment>.55)mode=2;
  if(!mode)continue;
  const ns=near(i).filter(j=>base[j]>=0),from=out[i],a=palette[from],isLine=!!darkLine[i],inner=inside[i]>=0?palette[base[inside[i]]]:a;
  let target,unavailable='';
  if(mode===1){
   // A dark line is intentional separation, not automatically a physical shadow.
   const anchor=isLine?a:inner;const dark=options.lineStyle==='dark'?Math.max(0,Math.min(luma(anchor)-14,45)):Math.max(0,luma(anchor)-28*strength);
   target=anchor.map(v=>v*dark/Math.max(1,luma(anchor)));
   if(options.lineStyle==='minimal'&&!explicit){mode=4;target=inner.map((v,k)=>a[k]*.5+v*.5);}
  }else if(mode===2){
   if(!light&&!explicit)unavailable='縁の光の方向が未指定';
   const anchor=isLine?inner:a;target=anchor.map(v=>v+(255-v)*.28*strength);
   if(explicit&&light&&alignment<-.2)report.lightMismatch++;
  }else if(mode===3){
   if(!explicit)unavailable='重なりの根拠を指定してください';
   target=a.map(v=>v*(1-.22*strength));
  }else{
   // Replace only an existing dark seam. A color difference is not a command to flatten all edges.
   const pool=ns.filter(j=>lum[base[j]]>lum[from]+8),average=pool.length?[0,1,2].map(k=>pool.reduce((s,j)=>s+palette[base[j]][k],0)/pool.length):a;
   target=isLine?a.map((v,k)=>options.policy==='blend'&&outer[i]?v*.25+average[k]*.5+(options.bgColor||[128,128,128])[k]*.25:v*.35+average[k]*.65):a;
   if(!isLine)unavailable='専用の暗い線がなく、現在の色面を維持';
  }
  if(unavailable){if(explicit){report.unsatisfied++;failures.push({i,mode,reason:unavailable});}continue;}
  let candidates=palette.map((c,k)=>({k,cost:dist(c,target)})).filter(v=>v.k!==from&&dist(palette[v.k],a)<.24).sort((a,b)=>a.cost-b.cost||a.k-b.k).slice(0,2);
  if(mode===1||mode===3)candidates=candidates.filter(v=>lum[v.k]<lum[from]-3);
  if(mode===2||mode===4)candidates=candidates.filter(v=>lum[v.k]>lum[from]+3);
  let adopted=false;
  for(const c of candidates){
   const to=c.k;
   function score(v){
    const value=palette[v],fidelity=dist(value,a)*(roles[i]===2?2.4:roles[i]===4?1.5:.28);
    let cost=dist(value,target)*2+fidelity;
    if(outer[i]){const before=Math.min(...backgrounds.map(bg=>Math.abs(luma(a)-luma(bg)))),after=Math.min(...backgrounds.map(bg=>Math.abs(lum[v]-luma(bg))));cost+=Math.max(0,before-after-14)/255*.15;}
    if(mode===4){const maxBefore=Math.max(0,...ns.map(j=>Math.abs(luma(a)-lum[base[j]]))),maxAfter=Math.max(0,...ns.map(j=>Math.abs(lum[v]-lum[base[j]])));cost+=Math.max(0,Math.min(18,maxBefore)-maxAfter)/255*.45;}
    return cost;
   }
   const before=score(from),after=score(to),sameNeighbors=ns.filter(j=>base[j]===from).length;
   // Do not erase a one-pixel bridge or point by merging all of its neighbors, even for fixed intent.
   const merges=ns.length>=2&&ns.every(j=>out[j]===to)&&sameNeighbors===0;
   const accepted=!merges&&after<before-1e-8;
   const reason=accepted?'指定表現への近さが改善し、保護・透過・パレット条件を維持':merges?'周囲との融合で細い特徴を失うため':'元の色や周囲の分離を保つ方が有利';
   history.push({indices:[i],before:[from],to:[to],accepted,scoreBefore:before,scoreAfter:after,mode,fixed:!!locked,kind:'boundary',label:names[mode]+'で境界を表す',candidateLabel:names[mode]+'の候補を比較',reason,x:i%w,y:Math.floor(i/w),w:1,h:1});
   if(accepted){out[i]=to;report.accepted++;adopted=true;break;}report.rejected++;
  }
  if(explicit&&!adopted){report.unsatisfied++;failures.push({i,mode,reason:candidates.length?'指定方式で改善する候補なし':'現在のパレットに使える候補色なし'});}
 }
 report.changed=out.reduce((s,v,i)=>s+(v!==base[i]),0);return result();
}
function appendReplay(data,result,w,h){
 if(!result)return data;
 // Append actual sequential decisions; do not replay a different upstream result.
 if(data.final.some((v,i)=>v!==result.base[i]))throw Error('Boundary replay baseline mismatch');
 const events=data.events.filter(e=>e.kind!=='finish').map(e=>({...e}));
 events.push({pixels:[],kind:'review',stage:'境界表現を見直す',text:'現在の仕上がりから、指定した線・光・陰・色差を比較する',at:0,holdMs:700});
 const chosen=new Set();for(const accepted of [true,false]){const ids=result.history.map((d,i)=>d.accepted===accepted?i:-1).filter(i=>i>=0);for(let k=0;k<Math.min(8,ids.length);k++)chosen.add(ids[Math.floor(k*ids.length/Math.min(8,ids.length))]);}
 const pending=new Map(),current=new Int16Array(result.base);
 const patch=(indices,to,kind,text,extra={})=>{const pixels=indices.map((i,j)=>[i,current[i],to[j]]);indices.forEach((i,j)=>current[i]=to[j]);events.push({pixels,kind,stage:'境界表現の仕上げ',text,at:indices[0]||0,...extra});};
 const flush=()=>{if(pending.size){const ids=[...pending.keys()];patch(ids,ids.map(i=>pending.get(i)),'paint','他の境界で採用した変更を反映');pending.clear();}};
 result.history.forEach((d,k)=>{if(!chosen.has(k)){if(d.accepted)d.indices.forEach((i,j)=>pending.set(i,d.to[j]));return;}flush();const extra={boundaryIndex:d.indices[0],scoreBefore:d.scoreBefore,scoreAfter:d.scoreAfter,scoreLabel:'指定表現・色の保持・分離の評価',focus:{x0:Math.max(0,d.x-5),y0:Math.max(0,d.y-5),x1:Math.min(w,d.x+6),y1:Math.min(h,d.y+6),name:names[d.mode]+'の境界'}};patch(d.indices,d.to,'trial',d.candidateLabel,extra);if(d.accepted)events.push({pixels:[],kind:'accept',stage:'境界表現を採用',text:'採用：'+d.reason,at:d.indices[0],...extra});else patch(d.indices,d.before,'reject','戻す：'+d.reason,extra);});flush();
 if(current.some((v,i)=>v!==result.adaptive[i]))throw Error('Boundary replay final mismatch');
 events.push({pixels:[],kind:'finish',stage:'完成',text:'境界表現の指定を反映した仕上がり',at:0,holdMs:1800});
 return {...data,events,final:current,summary:{...data.summary,accepted:(data.summary.accepted||0)+result.report.accepted,rejected:(data.summary.rejected||0)+result.report.rejected,shownTrials:(data.summary.shownTrials||0)+chosen.size}};
}
const api={run,raster,appendReplay,names};root.BoundaryCore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
