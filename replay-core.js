(function(root){'use strict';
function buildReplay(base,palette,w,h,journal){
 const current=new Int16Array(base.length).fill(-1),events=[];let painted=0;
 function patch(indices,values,stage,text,kind='draw',reason='',delta=null){let pixels=[];indices.forEach((i,j)=>{let v=Array.isArray(values)?values[j]:values;if(current[i]!==v){pixels.push([i,current[i],v]);current[i]=v;}});events.push({pixels,stage,text,kind,reason,delta,at:indices[0]??0});}
 // Coarse-to-fine construction is a synthesized drawing plan. Decisions below
 // are the actual, independently recorded outcomes of the cleanup algorithms.
 for(const step of [8,4,2]){let blocks=[];for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){let counts=new Map(),ids=[];for(let dy=0;dy<step&&y+dy<h;dy++)for(let dx=0;dx<step&&x+dx<w;dx++){let i=(y+dy)*w+x+dx;ids.push(i);counts.set(base[i],(counts.get(base[i])||0)+1);}let color=[...counts].sort((a,b)=>b[1]-a[1])[0][0];blocks.push({ids,color});}blocks.sort((a,b)=>a.color-b.color);for(const block of blocks)if(block.ids.some(i=>current[i]!==block.color)){patch(block.ids,block.color,step===8?'大まかな色置き':'形を絞る',step===8?'広い色面を置き、全体の配置をつかむ':`${step}ドット幅で塗り直し、形を細かくする`);painted++;}}
 const seen=new Uint8Array(base.length);for(let start=0;start<base.length;start++){if(seen[start])continue;let queue=[start];seen[start]=1;for(let j=0;j<queue.length;j++){let i=queue[j],x=i%w,y=Math.floor(i/w);for(const n of [x?i-1:-1,x<w-1?i+1:-1,y?i-w:-1,y<h-1?i+w:-1])if(n>=0&&!seen[n]&&base[n]===base[start]){seen[n]=1;queue.push(n);}}let changed=queue.filter(i=>current[i]!==base[i]);for(const i of changed){patch([i],base[i],'細部を打つ','同じ色のつながりをたどり、1ドットずつ仕上げる');painted++;}}
 let rejected=0,accepted=0,shownReject=0;for(const d of journal){if(d.accepted)accepted++;else rejected++;if(!d.accepted&&shownReject>=48)continue;if(!d.accepted)shownReject++;const name=d.stage==='cluster'?'色の塊を検討':'輪郭を検討';patch(d.indices,d.to,name,`${d.indices.length}ドットを別の色に置き換えて比較する`,'trial',d.reason,d.delta);if(d.accepted){events.push({pixels:[],stage:name,text:'採用：'+d.reason,kind:'accept',reason:d.reason,delta:d.delta,at:d.indices[0]});}else{patch(d.indices,d.before,name,'戻す：'+d.reason,'reject',d.reason,d.delta);}}
 events.push({pixels:[],stage:'完成',text:'色の塊と輪郭の整理が完了しました',kind:'finish',at:0});
 return {events,final:current,summary:{accepted,rejected,shownReject,painted}};
}
const api={buildReplay};if(typeof module!=='undefined')module.exports=api;root.ReplayCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
