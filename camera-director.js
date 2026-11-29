(function(root){'use strict';
const full={cx:.5,cy:.5,zoom:1,label:'全体表示'};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function viewFor(e,w,h,model){if(!e||e.kind==='finish'||e.kind==='review'||e.stage==='全体の下描き')return {...full};let part=e.part;if(part===undefined&&model?.active)part=model.names.findIndex(name=>e.stage.startsWith(name));const f=e.focus||model?.features?.find(f=>f.id===part);if(f){const base=Math.min(528/w,432/h),scale=Math.min(528/(f.x1-f.x0+10),432/(f.y1-f.y0+10));return {cx:(f.x0+f.x1)/2/w,cy:(f.y0+f.y1)/2/h,zoom:clamp(scale/base,1,8),label:f.name};}if(model?.active&&part===3){let features=model.features.filter(f=>f.id<7);if(features.length){let xs=features.flatMap(f=>[f.x0,f.x1]),ys=features.flatMap(f=>[f.y0,f.y1]),x0=Math.max(0,Math.min(...xs)-8),x1=Math.min(w,Math.max(...xs)+8),y0=Math.max(0,Math.min(...ys)-8),y1=Math.min(h,Math.max(...ys)+8),base=Math.min(528/w,432/h);return {cx:(x0+x1)/2/w,cy:(y0+y1)/2/h,zoom:clamp(Math.min(528/(x1-x0),432/(y1-y0))/base,1,4),label:'顔全体'};}}return {...full};}
function decorate(data,w,h,model){const events=[];let previous=null,detailCount=0,reviews=0,focuses=0;
function review(text){events.push({pixels:[],stage:'全体のバランスを確認',text,kind:'review',at:0,camera:{...full},holdMs:850});reviews++;}
for(const e of data.events){const view=viewFor(e,w,h,model),key=view.zoom>1.05?view.label:'full';if(e.kind==='finish'){if(previous&&previous!=='full')review('引いて、元絵と全体のバランスを見比べる');events.push({...e,camera:{...full}});continue;}
 if(key!==previous){if(previous&&previous!=='full')review('部位の仕上がりを全体の中で確認する');if(key!=='full'){events.push({pixels:[],stage:view.label+'に寄る',text:view.label+'を拡大して、ドットの形を確認する',kind:'focus',at:e.at,camera:view,holdMs:550});focuses++;}previous=key;detailCount=0;}
 if(key!=='full'&&['accept','reject'].includes(e.kind)&&++detailCount>=12){review('修正が続いたので、一度引いて全体の形と配置を確認する');events.push({pixels:[],stage:view.label+'に戻る',text:'全体を見たあと、同じ部位の調整に戻る',kind:'focus',at:e.at,camera:view,holdMs:450});detailCount=0;focuses++;}
 events.push({...e,camera:view});}
return {...data,events,summary:{...data.summary,reviews,focuses}};}
function approach(current,target,deltaMs){const t=1-Math.exp(-Math.min(Math.max(deltaMs,0),100)/130);return {cx:current.cx+(target.cx-current.cx)*t,cy:current.cy+(target.cy-current.cy)*t,zoom:current.zoom+(target.zoom-current.zoom)*t,label:target.label};}
const api={decorate,viewFor,approach,full};if(typeof module!=='undefined')module.exports=api;root.CameraDirector=api;
})(typeof globalThis!=='undefined'?globalThis:this);
