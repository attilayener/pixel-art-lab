const fs=require('fs'),path=require('path'),root=__dirname;
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const files=['i18n-prelude.js','i18n-dict-1.js','i18n-dict-2.js','i18n-dict-3.js','i18n-dict-4.js','i18n-dict-5.js','i18n-dict-6.js','i18n-dict-fix.js','i18n-extra.js','i18n.js','dither-core.js','galgame-core.js','placement-core.js','genre-core.js','general-core.js','study-samples.js','general-ui.js','character-core.js','feature-relations.js','hair-core.js','part-planner.js','character.js','relation-ui.js','hair-ui.js','recording-formats.js','camera-director.js','replay-scene.js','replay.js','dither-ui.js','galgame-study.js','galgame-ui.js','placement-ui.js','genre-ui.js','qa-core.js','tv-filter.js','boundary-core.js','boundary-ui.js','hardware-core.js','hardware-ui.js','showcase-core.js','app.js','showcase-ui.js','layout-ui.js'];
const worker=[read('core.js'),read('dither-core.js'),read('galgame-core.js'),read('placement-core.js'),`onmessage=e=>{try{
 const d=e.data,q=PixelCore.quantize(d.training,d.tw,d.th,d.colors),original=DitherCore.convert(d.pixels,d.w,d.h,q.palette,d.options);
 if(d.galgame){
  const marked=d.galgame.parts.some(Boolean),allocation=marked?GalgameCore.allocate(d.pixels,d.w,d.h,d.galgame.parts,d.colors,d.galgame.budgets):{palette:original.palette,ramps:[[],[],[],[]],remaining:original.palette.length,report:[1,2,3].map((role,j)=>({role,name:GalgameCore.names[role],pixels:0,requested:d.galgame.budgets[j],actual:0}))};
  const allocated=marked?DitherCore.convert(d.pixels,d.w,d.h,allocation.palette,d.options):original;
  original.galgame={...GalgameCore.refine(d.pixels,d.w,d.h,allocation,allocated.adaptive,d.galgame.parts,d.galgame.shades,d.options.mask),allocation};
 }
 if(d.placement){const current=original.galgame||original;original.placement=PlacementCore.refine(d.pixels,current.palette,d.w,d.h,current.adaptive,{...d.placement,mask:d.options.mask,parts:d.galgame?.parts,shades:d.galgame?.shades,ramps:original.galgame?.allocation.ramps});}
 postMessage(original);
}catch(error){postMessage({error:String(error.message||error)});}}`].join('\n;\n');
const genreWorker=[read('core.js'),read('genre-core.js'),'onmessage=e=>{try{const d=e.data;postMessage(GenreCore.run(d.raw,d.rw,d.rh,d.w,d.h,d.palette,d.baseline,d.cells,d.roles,d.protect,d.profile));}catch(error){postMessage({error:String(error.message||error)});}}'].join('\n;\n');
let html=read('index.template.html').replace('/*CORE*/',()=>read('core.js')).replace('/*DITHER_WORKER*/',()=> 'const DITHER_WORKER_SOURCE='+JSON.stringify(worker)+';').replace('/*APP*/',()=> 'const DEFAULT_SAMPLE_DATA='+JSON.stringify('data:image/png;base64,'+fs.readFileSync(path.join(root,'default-character.png')).toString('base64'))+';\nconst GENRE_WORKER_SOURCE='+JSON.stringify(genreWorker)+';\n'+files.map(read).join('\n;\n'));
html=html.replace('</style>',read('replay.css')+'</style>');fs.mkdirSync(path.join(root,'dist'),{recursive:true});fs.writeFileSync(path.join(root,'dist/index.html'),html);console.log('Built standalone HTML.');
