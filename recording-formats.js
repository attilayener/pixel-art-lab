(function(root){'use strict';
const candidates={mp4:['video/mp4;codecs=avc1.42E01F','video/mp4;codecs=avc1.42001F','video/mp4;codecs=avc1','video/mp4'],webm:['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']};
function supported(recorder){let result={mp4:null,webm:null};if(!recorder||typeof recorder.isTypeSupported!=='function')return result;for(const format of Object.keys(candidates))result[format]=candidates[format].find(mime=>recorder.isTypeSupported(mime))||null;return result;}
const api={supported};if(typeof module!=='undefined')module.exports=api;root.RecordingFormats=api;
})(typeof globalThis!=='undefined'?globalThis:this);
