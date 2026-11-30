'use strict';
(() => {
 if (typeof replayPanel === 'undefined') return;

 // Inject video pattern & HUD controls into replayPanel right above .replay-controls
 const bar = document.createElement('div');
 bar.className = 'showcase-controls';
 bar.innerHTML = `<label for="videoMode">動画パターン <select id="videoMode">${Object.values(ShowcaseCore.modes).map(m => `<option value="${m.id}">${m.label}</option>`).join('')}</select></label><label class="check" style="margin:0"><input type="checkbox" id="videoHud" checked>プロセスHUD（パレット・仕様バッジ）</label><span id="videoModeHint" class="showcase-hint"></span>`;
 const controls = replayPanel.querySelector('.replay-controls');
 if (controls) controls.before(bar);

 let showcaseSlides = [];
 let showcaseIdx = 0;
 let showcasePlaying = false;
 let showcaseRaf = 0;
 let showcaseSlideStart = 0;
 let showcaseRecording = null;
 let showcaseVideoCanvas = null;
 let showcaseTailMode = false;

 function getVideoMode() { return document.getElementById('videoMode')?.value || 'full'; }
 function isHudEnabled() { return !!document.getElementById('videoHud')?.checked; }

 function getActiveFinalPair() {
  if (typeof results === 'undefined' || !results.length || !w || !h) return null;
  const cards = [...document.querySelectorAll('#cards .card')];
  let idx = -1;
  cards.forEach((c, i) => { if (!c.hidden) idx = i; });
  if (idx < 0 || !results[idx]) idx = results.length - 1;
  const pal = (typeof stagePalettes !== 'undefined' && stagePalettes?.[idx]) || palette;
  return { base: results[0], final: results[idx], palette: pal };
 }

 function getHwOptsFromUI() {
  const parKey = document.getElementById('qaPar')?.value || 'sfc';
  const parScaleX = PixelQA.parPresets[parKey]?.scaleX || 8 / 7;
  return {
   space: document.getElementById('hwSpace')?.value || 'bgr555',
   hueShift: document.getElementById('hwHueShift')?.value || 'weak',
   tileLimit: +(document.getElementById('hwTileLimit')?.value || 15),
   ntsc: !!document.getElementById('tvNtsc')?.checked,
   parScaleX
  };
 }

 function drawProcessHud(canvas, info) {
  if (!isHudEnabled()) return;
  const g = canvas.getContext('2d'), W = 1280;
  // Top-right hardware / spec pill
  if (info.badge) {
   g.save();
   g.font = 'bold 14px sans-serif';
   const tw = g.measureText(info.badge).width;
   const bw = tw + 24, bh = 28, bx = W - 32 - bw, by = 18;
   g.fillStyle = '#1b2820';
   g.strokeStyle = '#5a7852';
   g.lineWidth = 1.5;
   g.beginPath();
   g.roundRect(bx, by, bw, bh, 14);
   g.fill();
   g.stroke();
   g.fillStyle = '#b9f477';
   g.textAlign = 'center';
   g.fillText(info.badge, bx + bw / 2, by + 19);
   g.restore();
  }
  // Palette swatch strip bottom-right above progress bar
  const pal = info.palette || [];
  if (pal.length) {
   g.save();
   const maxSwatches = Math.min(pal.length, 32);
   const sw = 14, gap = 3, totalW = maxSwatches * (sw + gap) - gap;
   const sx = W - 32 - totalW, sy = 650;
   g.fillStyle = '#a8b6c4';
   g.font = '12px sans-serif';
   g.textAlign = 'right';
   g.fillText(`PALETTE (${pal.length}色)`, sx - 10, sy + 11);
   for (let i = 0; i < maxSwatches; i++) {
    const c = pal[i];
    g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
    g.fillRect(sx + i * (sw + gap), sy, sw, sw);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1;
    g.strokeRect(sx + i * (sw + gap) + 0.5, sy + 0.5, sw - 1, sw - 1);
   }
   g.restore();
  }
 }

 function drawShowcaseSlide(canvas, slide, index, total) {
  const g = canvas.getContext('2d'), W = 1280, H = 720;
  g.fillStyle = '#10151b'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#b9f477'; g.font = 'bold 24px sans-serif';
  const modeLabel = ShowcaseCore.modes[getVideoMode()]?.label || 'プロセス動画';
  g.fillText('ドット絵 / ' + modeLabel, 32, 38);
  g.fillStyle = '#a8b6c4'; g.font = '16px sans-serif';
  g.fillText('REFERENCE / 元絵', 48, 83);
  g.fillText('PROCESS / 出力プレビュー', 680, 83);
  g.textAlign = 'right'; g.fillStyle = '#b9f477';
  g.fillText(`SLIDE ${index + 1} / ${total}`, 1232, 83);
  g.textAlign = 'left';

  const ref = { x: 32, y: 100, w: 592, h: 496 }, work = { x: 656, y: 100, w: 592, h: 496 };
  function checker(r) {
   g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
   g.fillStyle = '#252d35'; g.fillRect(r.x, r.y, r.w, r.h);
   g.fillStyle = '#2d3740';
   for (let y = 0; y < r.h; y += 16) for (let x = 0; x < r.w; x += 16) if ((x / 16 + y / 16) % 2 === 0) g.fillRect(r.x + x, r.y + y, 16, 16);
   g.restore();
  }
  checker(ref); checker(work);

  if (replayReference) {
   const rs = Math.min((ref.w - 32) / replayReference.width, (ref.h - 32) / replayReference.height);
   const rw = replayReference.width * rs, rh = replayReference.height * rs;
   g.imageSmoothingEnabled = true;
   g.drawImage(replayReference, ref.x + (ref.w - rw) / 2, ref.y + (ref.h - rh) / 2, rw, rh);
  }

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  tmp.getContext('2d').putImageData(new ImageData(slide.rgba, w, h), 0, 0);

  const parX = slide.parScaleX || 1;
  const fit = Math.min((work.w - 32) / (w * parX), (work.h - 32) / h);
  const scale = fit < 1 ? fit : Math.floor(fit);
  const dw = Math.max(1, Math.round(w * scale * parX)), dh = Math.max(1, Math.round(h * scale));
  const dx = Math.round(work.x + (work.w - dw) / 2), dy = Math.round(work.y + (work.h - dh) / 2);

  g.save(); g.beginPath(); g.rect(work.x, work.y, work.w, work.h); g.clip();
  g.imageSmoothingEnabled = false;
  g.drawImage(tmp, dx, dy, dw, dh);
  if (slide.scanlines) {
   g.fillStyle = 'rgba(0,0,0,0.28)';
   for (let y = dy + 2; y < dy + dh; y += 4) g.fillRect(dx, y, dw, 1);
  }
  g.restore();

  g.fillStyle = '#eaf0f5'; g.font = 'bold 22px sans-serif';
  g.fillText(slide.stage, 32, 634, 860);
  g.font = '16px sans-serif'; g.fillStyle = '#a8b6c4';
  g.fillText(slide.text, 32, 667, 820);
  g.fillStyle = '#303c47'; g.fillRect(32, 695, 1216, 4);
  g.fillStyle = '#b9f477'; g.fillRect(32, 695, 1216 * ((index + 1) / Math.max(1, total)), 4);

  drawProcessHud(canvas, { badge: slide.badge, palette: slide.palette });
 }

 // Enhance existing drawReplayScene with Process HUD when in full / full_hw mode
 const origDrawReplayScene = window.drawReplayScene;
 if (typeof origDrawReplayScene === 'function') {
  window.drawReplayScene = function (canvas, e) {
   origDrawReplayScene(canvas, e);
   if (isHudEnabled() && typeof replayW === 'number' && replayW > 0) {
    const s = replayData?.summary;
    const badge = `${replayW}×${replayH}px | ${replayPalette.length}色` + (s ? ` | 採用${s.accepted} / 見送り${s.rejected}` : '');
    drawProcessHud(canvas, { badge, palette: replayPalette });
   }
  };
 }

 function stopShowcase() {
  showcasePlaying = false;
  cancelAnimationFrame(showcaseRaf);
  showcaseTailMode = false;
  if ($('replayPlay')) $('replayPlay').textContent = '制作を再生';
 }

 function rebuildShowcaseSlides() {
  const mode = getVideoMode();
  const hint = document.getElementById('videoModeHint');
  if (hint) hint.textContent = ShowcaseCore.modes[mode]?.durationHint || '';
  const pair = getActiveFinalPair();
  if (!pair) { showcaseSlides = []; return; }
  const deps = { PixelCore, PixelQA, HardwareCore };
  if (mode === 'digest') {
   showcaseSlides = ShowcaseCore.buildDigestSlides(pair.base, pair.final, pair.palette, w, h, deps, getHwOptsFromUI());
  } else if (mode === 'hardware_reel') {
   showcaseSlides = ShowcaseCore.buildHardwareReelSlides(pair.final, pair.palette, w, h, deps);
  } else if (mode === 'full_hw') {
   showcaseSlides = ShowcaseCore.buildHardwareFinishTail(pair.final, pair.palette, w, h, deps, getHwOptsFromUI());
  } else {
   showcaseSlides = [];
  }
 }

 function renderShowcaseSlide(idx) {
  if (!showcaseSlides.length) return;
  showcaseIdx = Math.max(0, Math.min(idx, showcaseSlides.length - 1));
  const slide = showcaseSlides[showcaseIdx];
  drawShowcaseSlide($('replayScene'), slide, showcaseIdx, showcaseSlides.length);
  if (showcaseVideoCanvas) drawShowcaseSlide(showcaseVideoCanvas, slide, showcaseIdx, showcaseSlides.length);
  $('replayPhase').textContent = slide.stage;
  $('replayPhase').className = 'replay-phase accept';
  $('replayAction').textContent = slide.text;
  $('replayRule').textContent = slide.badge || '';
  $('replayTimeline').max = Math.max(0, showcaseSlides.length - 1);
  $('replayTimeline').value = showcaseIdx;
  $('replayPosition').textContent = `${showcaseIdx + 1} / ${showcaseSlides.length} スライド`;
 }

 function playShowcase(onFinished) {
  if (!showcaseSlides.length) rebuildShowcaseSlides();
  if (!showcaseSlides.length) return;
  showcasePlaying = true;
  showcaseSlideStart = performance.now();
  $('replayPlay').textContent = '一時停止';
  renderShowcaseSlide(showcaseIdx);
  function tick(now) {
   if (!showcasePlaying) return;
   const slide = showcaseSlides[showcaseIdx];
   const speed = Math.max(1, +$('replaySpeed').value || 4);
   const scale = speed <= 1 ? 1.4 : speed >= 48 ? 0.45 : speed >= 12 ? 0.7 : 1;
   const dur = (slide.durationMs || 2000) * scale;
   if (showcaseVideoCanvas) {
    drawShowcaseSlide(showcaseVideoCanvas, slide, showcaseIdx, showcaseSlides.length);
    const track = showcaseRecording?.stream?.getVideoTracks?.()[0];
    if (track && typeof track.requestFrame === 'function') track.requestFrame();
   }
   if (now - showcaseSlideStart >= dur) {
    if (showcaseIdx + 1 < showcaseSlides.length) {
     showcaseIdx++;
     showcaseSlideStart = now;
     renderShowcaseSlide(showcaseIdx);
    } else {
     stopShowcase();
     if (typeof onFinished === 'function') onFinished();
     return;
    }
   }
   showcaseRaf = requestAnimationFrame(tick);
  }
  showcaseRaf = requestAnimationFrame(tick);
 }

 // Hook full_hw tail seamlessly after replayFinishRecording
 const origReplayFinish = window.replayFinishRecording;
 window.replayFinishRecording = function (recorder) {
  if (getVideoMode() === 'full_hw') {
   rebuildShowcaseSlides();
   if (showcaseSlides.length) {
    showcaseTailMode = true;
    showcaseIdx = 0;
    showcaseVideoCanvas = replayVideoCanvas;
    showcaseRecording = recorder;
    playShowcase(() => {
     showcaseVideoCanvas = null;
     showcaseRecording = null;
     if (replayRecording === recorder && recorder.state !== 'inactive') recorder.stop();
    });
    return;
   }
  }
  if (typeof origReplayFinish === 'function') origReplayFinish(recorder);
 };

 // Intercept playback & export buttons when in slide-based showcase modes (digest / hardware_reel)
 const origPlayClick = $('replayPlay').onclick;
 const origStepClick = $('replayStep').onclick;
 const origRestartClick = $('replayRestart').onclick;
 const origEndClick = $('replayEnd').onclick;
 const origTimelineInput = $('replayTimeline').oninput;
 const origExportClick = $('replayExport').onclick;

 function isSlideOnlyMode() {
  const m = getVideoMode();
  return m === 'digest' || m === 'hardware_reel';
 }

 $('replayPlay').onclick = () => {
  if (!isSlideOnlyMode()) { origPlayClick(); return; }
  if (showcasePlaying) { stopShowcase(); return; }
  rebuildShowcaseSlides();
  if (showcaseIdx >= showcaseSlides.length - 1) showcaseIdx = 0;
  playShowcase();
 };

 $('replayStep').onclick = () => {
  if (!isSlideOnlyMode()) { origStepClick(); return; }
  stopShowcase(); rebuildShowcaseSlides();
  renderShowcaseSlide(Math.min(showcaseSlides.length - 1, showcaseIdx + 1));
 };

 $('replayRestart').onclick = () => {
  if (!isSlideOnlyMode()) { origRestartClick(); return; }
  stopShowcase(); rebuildShowcaseSlides();
  renderShowcaseSlide(0);
 };

 $('replayEnd').onclick = () => {
  if (!isSlideOnlyMode()) { origEndClick(); return; }
  stopShowcase(); rebuildShowcaseSlides();
  renderShowcaseSlide(showcaseSlides.length - 1);
 };

 $('replayTimeline').oninput = e => {
  if (!isSlideOnlyMode()) { origTimelineInput(e); return; }
  stopShowcase(); rebuildShowcaseSlides();
  renderShowcaseSlide(+e.target.value);
 };

 $('replayExport').onclick = () => {
  if (!isSlideOnlyMode()) { origExportClick(); return; }
  if (showcaseRecording) {
   stopShowcase();
   showcaseRecording.onstop = null;
   if (showcaseRecording.state !== 'inactive') showcaseRecording.stop();
   showcaseRecording.stream.getTracks().forEach(t => t.stop());
   showcaseRecording = null; showcaseVideoCanvas = null;
   replaySetRecordingControls(false);
   $('replayMessage').textContent = '録画を中止しました。';
   return;
  }
  rebuildShowcaseSlides();
  if (!showcaseSlides.length) return;
  const format = $('replayFormat').value, mime = replaySupportedFormats[format];
  if (!mime) { $('replayMessage').textContent = '選択した形式で録画できません。保存形式を変更してください。'; return; }
  try {
   showcaseIdx = 0;
   showcaseVideoCanvas = document.createElement('canvas');
   showcaseVideoCanvas.width = 1280; showcaseVideoCanvas.height = 720;
   const stream = showcaseVideoCanvas.captureStream(30);
   const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
   const chunks = [];
   showcaseRecording = recorder;
   recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
   recorder.onstop = () => {
    const actualType = recorder.mimeType || mime;
    const ext = actualType.startsWith('video/mp4') ? 'mp4' : actualType.startsWith('video/webm') ? 'webm' : format;
    if (chunks.length) {
     const blob = new Blob(chunks, { type: actualType.split(';')[0] });
     const url = URL.createObjectURL(blob), a = document.createElement('a');
     a.href = url; a.download = `${replayFile || 'pixel'}-${getVideoMode()}.${ext}`;
     a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
     $('replayMessage').textContent = `${ext.toUpperCase()}形式で「${ShowcaseCore.modes[getVideoMode()].label}」動画を保存しました。`;
    }
    stream.getTracks().forEach(t => t.stop());
    showcaseRecording = null; showcaseVideoCanvas = null;
    replaySetRecordingControls(false);
   };
   replaySetRecordingControls(true);
   renderShowcaseSlide(0);
   recorder.start(1000);
   $('replayMessage').textContent = `${format.toUpperCase()}で録画中です。完了までそのままお待ちください。`;
   playShowcase(() => {
    setTimeout(() => {
     if (showcaseRecording === recorder && recorder.state !== 'inactive') recorder.stop();
    }, 600);
   });
  } catch (err) {
   stopShowcase();
   replaySetRecordingControls(false);
   $('replayMessage').textContent = '録画を開始できませんでした。別の保存形式でお試しください。';
  }
 };

 function onVideoModeChange() {
  stopShowcase();
  if (typeof replayStop === 'function') replayStop();
  rebuildShowcaseSlides();
  if (isSlideOnlyMode()) {
   showcaseIdx = 0;
   renderShowcaseSlide(0);
  } else if (typeof replayRender === 'function') {
   if (replayData) $('replayTimeline').max = replayData.events.length;
   replayRender();
  }
 }

 document.getElementById('videoMode').onchange = onVideoModeChange;
 document.getElementById('videoHud').onchange = () => {
  if (isSlideOnlyMode()) renderShowcaseSlide(showcaseIdx);
  else if (typeof replaySceneFrame === 'function') replaySceneFrame();
 };

 // Refresh slides automatically when replaySet is called (e.g. new image or mode)
 const origReplaySet = window.replaySet;
 if (typeof origReplaySet === 'function') {
  window.replaySet = function (...args) {
   stopShowcase();
   origReplaySet.apply(this, args);
   rebuildShowcaseSlides();
   if (isSlideOnlyMode()) {
    showcaseIdx = 0;
    renderShowcaseSlide(0);
   }
  };
 }
})();
