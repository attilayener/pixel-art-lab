'use strict';
// Original procedural portrait. Part maps are drawn alongside its shapes, not inferred from an uploaded image.
function galgameStudy(){const canvas=document.createElement('canvas'),parts=document.createElement('canvas'),shades=document.createElement('canvas');for(const c of [canvas,parts,shades]){c.width=640;c.height=480;}const g=canvas.getContext('2d'),p=parts.getContext('2d'),s=shades.getContext('2d');
 function gradient(x,y,x1,y1,colors){const v=g.createLinearGradient(x,y,x1,y1);colors.forEach((c,i)=>v.addColorStop(i/(colors.length-1),c));return v;}
 function ellipse(x,y,rx,ry,fill,role,shade=0){for(const [ctx,color]of [[g,fill],[p,`rgb(${role*60},0,0)`],[s,`rgb(${shade*60},0,0)`]]){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}}
 function poly(points,fill,role,shade=0){for(const [ctx,color]of [[g,fill],[p,`rgb(${role*60},0,0)`],[s,`rgb(${shade*60},0,0)`]]){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}}
 g.fillStyle=gradient(0,0,640,480,['#26364b','#927c91','#ead6b5']);g.fillRect(0,0,640,480);
 ellipse(320,224,164,210,gradient(180,20,460,390,['#131f38','#416582','#1a273d']),2,1);
 poly([[170,480],[210,390],[286,355],[354,355],[430,390],[470,480]],gradient(200,360,440,480,['#d7e2dc','#5e8793']),0);
 ellipse(320,355,35,56,gradient(285,310,350,390,['#ba706e','#f5c6ab']),1,1);
 ellipse(320,224,116,140,gradient(220,100,420,330,['#a96165','#e8a48e','#ffe6bf']),1,1);
 poly([[215,139],[312,110],[423,143],[416,188],[340,153],[255,188]],'#a6646b',1,2);
 for(const x of [272,368]){ellipse(x,230,32,43,'#f9f3e9',0);ellipse(x,235,22,33,gradient(x,205,x,269,['#382e34','#987245','#f0ce87']),3);ellipse(x,236,8,22,'#322d36',3);ellipse(x-7,215,6,7,'#fff5dc',0);g.strokeStyle='#2a2638';g.lineWidth=5;g.beginPath();g.ellipse(x,228,32,42,0,Math.PI,Math.PI*2);g.stroke();}
 poly([[199,188],[214,81],[271,49],[340,48],[425,94],[446,199],[395,139],[384,178],[328,114],[335,174],[279,122],[250,188],[239,151]],gradient(220,70,420,205,['#1c304c','#5c8198','#243a55']),2,1);
 g.strokeStyle='#743f4c';g.lineWidth=3;g.beginPath();g.moveTo(302,305);g.quadraticCurveTo(321,317,339,303);g.stroke();
 canvas.galgameMasks={parts,shades};return canvas;
}
