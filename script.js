const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const body = document.body;
const articleContent = $('#articleContent');
let targetProximity = 0, currentProximity = 0, detector, cameraActive = false, latestFaceRatio = null;
let readingRange = { far: null, comfortable: null, near: null }, calibrationStage = 0;
let manualScale = 1, manualLeading = 1.62, highContrast = false;
let currentObjectURL = null, gazeEnabled = false, gazeLowSince = null, lastGazeScroll = 0, gazeZoomDismissedUntil = 0;
let cameraStream = null, visionRuntime = null, handDetector = null, handLoopRunning = false, handControlEnabled = false;
let lastHandPoint = null, lastHandSampleAt = 0, lastGestureAt = 0, zoomPinchY = null;
let arrivalStep = 0, gestureGuideStep = 0, ambientContext = null, ambientNodes = [], careDemoSeen = false, distanceDetectionEnabled = true;
let noteMode = 'write', quoteDraft = '', savedNotes = [], highlights = [], drawing = false, sketchDirty = false;
let activePDFRender = 0;
let readingTabs = [], activeReadingTab = null;
let selectedReadingText = '', pendingHighlightRange = null, lastHandDetectedAt = 0, distancePauseUntil = 0, stableFaceRatio = null, stableFaceCenter = null, lastFaceAt = 0, lastDistanceUpdateAt = 0, publishedFaceRatio = null;
let projectStatementFocused = false, libraryFocusAnimating = false, libraryDemoStep = 0, libraryDemoActive = false, libraryDemoSeen = false, libraryDemoReadyAt = 0, libraryDemoTimer = null;
let readerDemoStep = 0, readerDemoActive = false, readerDemoSeen = false;
const highlightRanges = new Map();
const libraryDemoSteps = [
  { target: '#projectStatement', glyph: '↟', title: 'Start with the reason.', copy: 'This reader begins by noticing the posture dense screens can create. The page pauses here before introducing its tools.', gesture: 'Next: wait three seconds, then click Next or make an OK sign.' },
  { target: '#urlForm', glyph: '↗', title: 'Open one focused source.', copy: 'Bring in a public course article, library essay, or newsletter. The reader makes a dedicated reading space around it.', gesture: 'Use the visible controls now, or click Next after the short pause.' },
  { target: '.text-card', glyph: '⌁', title: 'Keep personal material local.', copy: 'Paste a passage or open your own document. The reader stays in this browser and does not create a library history.', gesture: 'After importing, distance sensing and hand controls remain optional.' },
  { target: '.library-note', glyph: '✦', title: 'Mark what you want to return to.', copy: 'Inside the reader, selected passages can become local highlights, quotes, drawings, or typed notes. Search highlights from the notebook.', gesture: 'Click Start reading, or make an OK sign after the pause.' }
];
const readerDemoSteps = [
  { target: '#handToggle', glyph: '✋', title: 'Hand control', copy: 'Turn this on to sweep through a reading without touching the trackpad. Pinch and lift to make type larger.' },
  { target: '#gazeToggle', glyph: '◉', title: 'Gaze reading', copy: 'When your gaze rests near the bottom edge, the reading viewport moves slowly. Press Escape to leave magnification.' },
  { target: '#distanceToggle', glyph: '↔', title: 'Distance sensing', copy: 'Turn this off whenever you want. When a hand is detected, distance changes pause so gestures never resize the page.' },
  { target: '#distanceDockToggle', glyph: '◌', title: 'Your range', copy: 'Open the floating reading-distance panel to see or adjust the current range without leaving the text.' },
  { target: '#notesToggle', glyph: '✎', title: 'Notebook', copy: 'Save typed notes, quotes, sketches, and local highlights. Search your highlighted passages from the notebook.' },
  { target: '#controlsToggle', glyph: '≡', title: 'Manual type controls', copy: 'Choose a font, size, line spacing, and paper manually. The reset icon beside this tool recalibrates your saved range.' }
];
const gestureGuideSteps = [
  { src: 'assets/gestures/scroll-down.gif', alt: 'Scroll down gesture: move the page downward', label: 'Scroll down · move the page downward' },
  { src: 'assets/gestures/scroll-up.gif', alt: 'Scroll up gesture: move the page upward', label: 'Scroll up · move the page upward' },
  { src: 'assets/gestures/point-left.gif', alt: 'Point left gesture: go back to the previous page', label: 'Point left · go back' },
  { src: 'assets/gestures/ok.gif', alt: 'OK gesture: confirm or select', label: 'OK · confirm and select' }
];

function setView(view) {
  document.querySelectorAll('[data-view-panel]').forEach((panel) => panel.hidden = panel.dataset.viewPanel !== view);
  document.querySelectorAll('.nav-link').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function focusProjectStatement() {
  if (projectStatementFocused || $('#libraryView').hidden) return false;
  const statement = $('#projectStatement'); if (!statement) return false;
  projectStatementFocused = true; libraryFocusAnimating = true;
  const box = statement.getBoundingClientRect(), top = window.scrollY + box.top + box.height / 2 - window.innerHeight / 2;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  window.setTimeout(() => { libraryFocusAnimating = false; startLibraryDemo(); }, 800);
  return true;
}
function setLibraryDemoStep(step) {
  libraryDemoStep = Math.max(0, Math.min(libraryDemoSteps.length - 1, step));
  const item = libraryDemoSteps[libraryDemoStep];
  $('#libraryDemoCount').textContent = `${libraryDemoStep + 1} / ${libraryDemoSteps.length}`;
  $('#libraryDemoGlyph').textContent = item.glyph; $('#libraryDemoTitle').textContent = item.title;
  $('#libraryDemoCopy').textContent = item.copy; $('#libraryDemoGesture').textContent = item.gesture;
  document.querySelectorAll('.demo-target-active').forEach((target) => target.classList.remove('demo-target-active'));
  const target = document.querySelector(item.target); target?.classList.add('demo-target-active');
  target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(positionLibraryDemo, 560);
  lockLibraryDemoAdvance();
}
function startLibraryDemo() {
  if (libraryDemoSeen || $('#libraryView').hidden) return;
  libraryDemoActive = true; $('#libraryDemoCallout').style.visibility = 'hidden'; $('#libraryDemo').hidden = false; setLibraryDemoStep(0);
}
function finishLibraryDemo() {
  libraryDemoSeen = true; libraryDemoActive = false; clearInterval(libraryDemoTimer); document.querySelectorAll('.demo-target-active').forEach((target) => target.classList.remove('demo-target-active')); $('#libraryDemo').hidden = true;
}
function advanceLibraryDemo() {
  if (performance.now() < libraryDemoReadyAt) return;
  if (libraryDemoStep < libraryDemoSteps.length - 1) setLibraryDemoStep(libraryDemoStep + 1);
  else finishLibraryDemo();
}
function lockLibraryDemoAdvance() {
  const button = $('#libraryDemoNext'); libraryDemoReadyAt = performance.now() + 3000; button.disabled = true; clearInterval(libraryDemoTimer);
  const update = () => { const remaining = Math.max(0, Math.ceil((libraryDemoReadyAt - performance.now()) / 1000)); button.textContent = remaining ? `Next in ${remaining}s` : libraryDemoStep === libraryDemoSteps.length - 1 ? 'Start reading' : 'Next'; button.disabled = remaining > 0; if (!remaining) clearInterval(libraryDemoTimer); };
  update(); libraryDemoTimer = setInterval(update, 120);
}
function positionLibraryDemo() {
  if (!libraryDemoActive) return;
  const item = libraryDemoSteps[libraryDemoStep], target = document.querySelector(item.target), callout = $('#libraryDemoCallout'), line = $('#libraryDemoLine'), path = $('#libraryDemoPath'); if (!target || !callout || !line || !path) return;
  const rect = target.getBoundingClientRect(), gap = 30, calloutWidth = Math.min(360, window.innerWidth - 32), useRight = rect.right < window.innerWidth * .57;
  callout.style.width = `${calloutWidth}px`; const calloutHeight = callout.offsetHeight;
  const left = Math.max(16, Math.min(window.innerWidth - calloutWidth - 16, useRight ? rect.right + gap : rect.left - calloutWidth - gap));
  const top = Math.max(16, Math.min(window.innerHeight - calloutHeight - 16, rect.top + rect.height / 2 - calloutHeight / 2));
  callout.style.left = `${left}px`; callout.style.top = `${top}px`;
  callout.style.visibility = 'visible';
  const startX = useRight ? rect.right : rect.left, startY = Math.max(20, Math.min(window.innerHeight - 20, rect.top + rect.height / 2));
  const endX = useRight ? left : left + calloutWidth, endY = top + calloutHeight / 2;
  line.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`); path.setAttribute('d', `M ${startX} ${startY} C ${(startX + endX) / 2} ${startY}, ${(startX + endX) / 2} ${endY}, ${endX} ${endY}`);
}
function setReaderDemoStep(step) {
  readerDemoStep = Math.max(0, Math.min(readerDemoSteps.length - 1, step)); const item = readerDemoSteps[readerDemoStep];
  $('#readerDemoCount').textContent = `${readerDemoStep + 1} / ${readerDemoSteps.length}`; $('#readerDemoGlyph').textContent = item.glyph; $('#readerDemoTitle').textContent = item.title; $('#readerDemoCopy').textContent = item.copy; $('#readerDemoPrevious').disabled = readerDemoStep === 0; $('#readerDemoNext').textContent = readerDemoStep === readerDemoSteps.length - 1 ? 'Start reading' : 'Next';
  document.querySelectorAll('.demo-target-active').forEach((target) => target.classList.remove('demo-target-active')); document.querySelector(item.target)?.classList.add('demo-target-active'); window.setTimeout(positionReaderDemo, 120);
}
function startReaderDemo() { if (readerDemoSeen || $('#readerView').hidden) return; readerDemoActive = true; $('#readerDemoCallout').style.visibility = 'hidden'; $('#readerDemo').hidden = false; setReaderDemoStep(0); }
function finishReaderDemo() { readerDemoSeen = true; readerDemoActive = false; document.querySelectorAll('.demo-target-active').forEach((target) => target.classList.remove('demo-target-active')); $('#readerDemo').hidden = true; }
function advanceReaderDemo() { if (readerDemoStep < readerDemoSteps.length - 1) setReaderDemoStep(readerDemoStep + 1); else finishReaderDemo(); }
function positionReaderDemo() {
  if (!readerDemoActive) return; const item = readerDemoSteps[readerDemoStep], target = document.querySelector(item.target), callout = $('#readerDemoCallout'), line = $('#readerDemoLine'), path = $('#readerDemoPath'); if (!target || !callout || !line || !path) return;
  const rect = target.getBoundingClientRect(), calloutWidth = Math.min(340, window.innerWidth - 32), useRight = rect.right < window.innerWidth * .58; callout.style.width = `${calloutWidth}px`; const calloutHeight = callout.offsetHeight;
  const left = Math.max(16, Math.min(window.innerWidth - calloutWidth - 16, useRight ? rect.right + 24 : rect.left - calloutWidth - 24)), top = Math.max(16, Math.min(window.innerHeight - calloutHeight - 16, rect.bottom + 28)); callout.style.left = `${left}px`; callout.style.top = `${top}px`; callout.style.visibility = 'visible';
  const startX = useRight ? rect.right : rect.left, startY = rect.top + rect.height / 2, endX = useRight ? left : left + calloutWidth, endY = top + calloutHeight / 2; line.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`); path.setAttribute('d', `M ${startX} ${startY} C ${(startX + endX) / 2} ${startY}, ${(startX + endX) / 2} ${endY}, ${endX} ${endY}`);
}
function toast(message) { const item = $('#toast'); item.textContent = message; item.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => item.classList.remove('show'), 3600); }
function setToolButton(button, pressed, label) { button.setAttribute('aria-pressed', String(pressed)); button.classList.toggle('is-on', pressed); const text = button.querySelector('span'); if (text) text.textContent = label; }
function drawGestureFallback(canvas) { const c = canvas.getContext('2d'), w = canvas.width = 640, h = canvas.height = 500; c.fillStyle = '#07110e'; c.fillRect(0,0,w,h); c.strokeStyle = '#f6c18d'; c.lineWidth = 72; c.lineCap = 'round'; [[[310,375],[310,130]],[[245,365],[205,180]],[[370,365],[420,190]],[[430,390],[500,265]],[[235,380],[115,285]]].forEach(([a,b])=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();}); c.beginPath();c.arc(320,365,115,0,Math.PI*2);c.fillStyle='#f6c18d';c.fill();c.strokeStyle='#ff6f1b';c.lineWidth=8;[[310,125,48],[115,280,42],[500,260,42]].forEach(([x,y,r])=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();});c.fillStyle='#ff6f1b';c.font='600 24px sans-serif';c.fillText('↑ sweep',42,52);c.fillText('OK continue',390,52);c.fillText('← previous',42,465); }
async function startGestureShader() {
  const canvas = $('#gestureShader'); if (!canvas) return;
  const gl = canvas.getContext('webgl'); if (!gl) { drawGestureFallback(canvas); return; }
  let source; try { const response = await fetch('/gesture-guide.glsl'); if (!response.ok) throw new Error('missing shader'); source = await response.text(); } catch { drawGestureFallback(canvas); return; } const fragment = `${source}\nvoid main(){mainImage(gl_FragColor,gl_FragCoord.xy);}`;
  const vertex = 'attribute vec2 p; void main(){gl_Position=vec4(p,0.0,1.0);}';
  const compile = (type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)); return shader; };
  try { const program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment)); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)); canvas.closest('.gesture-visual')?.classList.add('shader-ready'); const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW); const position = gl.getAttribLocation(program, 'p'); const resolution = gl.getUniformLocation(program, 'iResolution'), time = gl.getUniformLocation(program, 'iTime'); const draw = (now) => { const ratio = Math.min(devicePixelRatio || 1, 2), width = Math.floor(canvas.clientWidth * ratio), height = Math.floor(canvas.clientHeight * ratio); if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; gl.viewport(0,0,width,height); } gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(resolution, width, height, 1); gl.uniform1f(time, now * .001); gl.drawArrays(gl.TRIANGLES, 0, 3); requestAnimationFrame(draw); }; requestAnimationFrame(draw); } catch { canvas.closest('.gesture-visual')?.classList.remove('shader-ready'); }
}
async function readServerResponse(response) {
  const raw = await response.text();
  try { return JSON.parse(raw); }
  catch { throw new Error(raw || `The local reader server stopped responding (HTTP ${response.status}). Restart Start Local Server.command and try again.`); }
}
function safeTextToHTML(text) { return text.trim().split(/\n\s*\n/).filter(Boolean).map((paragraph) => `<p>${escapeHTML(paragraph).replace(/\n/g, '<br>')}</p>`).join(''); }
function escapeHTML(value) { const node = document.createElement('div'); node.textContent = value; return node.innerHTML; }
function markdownInline(value) {
  return escapeHTML(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}
function markdownToHTML(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n'); let output = [], paragraph = [], listType = null, code = [], inCode = false;
  const flushParagraph = () => { if (paragraph.length) { output.push(`<p>${markdownInline(paragraph.join(' '))}</p>`); paragraph = []; } };
  const flushList = () => { if (listType) { output.push(`</${listType}>`); listType = null; } };
  const flushCode = () => { output.push(`<pre><code>${escapeHTML(code.join('\n'))}</code></pre>`); code = []; };
  lines.forEach((line) => {
    if (line.trim().startsWith('```')) { if (inCode) flushCode(); else { flushParagraph(); flushList(); } inCode = !inCode; return; }
    if (inCode) { code.push(line); return; }
    if (!line.trim()) { flushParagraph(); flushList(); return; }
    const heading = line.match(/^(#{1,4})\s+(.+)$/); if (heading) { flushParagraph(); flushList(); const level = heading[1].length; output.push(`<h${level}>${markdownInline(heading[2])}</h${level}>`); return; }
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) { flushParagraph(); flushList(); output.push('<hr>'); return; }
    const quote = line.match(/^>\s?(.*)$/); if (quote) { flushParagraph(); flushList(); output.push(`<blockquote>${markdownInline(quote[1])}</blockquote>`); return; }
    const unordered = line.match(/^[-*+]\s+(.+)$/), ordered = line.match(/^\d+\.\s+(.+)$/); if (unordered || ordered) { flushParagraph(); const type = unordered ? 'ul' : 'ol'; if (listType !== type) { flushList(); listType = type; output.push(`<${type}>`); } output.push(`<li>${markdownInline((unordered || ordered)[1])}</li>`); return; }
    flushList(); paragraph.push(line.trim());
  });
  flushParagraph(); flushList(); if (inCode) flushCode(); return output.join('') || '<p>No readable Markdown content was found.</p>';
}
async function renderPDFForReader(sourceUrl) {
  const stack = $('#pdfCanvasStack'), fallback = $('#pdfFrame'), renderID = ++activePDFRender;
  stack.hidden = false; fallback.hidden = true; stack.innerHTML = '<p class="pdf-loading">Preparing your local reading copy…</p>';
  try {
    const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
    const localSource = /^https?:/i.test(sourceUrl) ? `/api/pdf?url=${encodeURIComponent(sourceUrl)}` : sourceUrl;
    const pdf = await pdfjs.getDocument(localSource).promise; if (renderID !== activePDFRender) return;
    stack.innerHTML = '';
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number); if (renderID !== activePDFRender) return;
      const baseViewport = page.getViewport({ scale: 1 });
      const availableWidth = Math.max(320, Math.min(900, stack.clientWidth - 48 || 760));
      const viewport = page.getViewport({ scale: availableWidth / baseViewport.width });
      const pageElement = document.createElement('section'); pageElement.className = 'pdf-page'; pageElement.style.width = `${viewport.width}px`;
      const canvas = document.createElement('canvas'), context = canvas.getContext('2d'); const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * ratio); canvas.height = Math.floor(viewport.height * ratio); canvas.style.width = `${viewport.width}px`; canvas.style.height = `${viewport.height}px`;
      await page.render({ canvasContext: context, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] }).promise;
      const textLayer = document.createElement('div'); textLayer.className = 'pdf-text-layer'; textLayer.style.width = `${viewport.width}px`; textLayer.style.height = `${viewport.height}px`;
      const textContent = await page.getTextContent();
      textContent.items.forEach((item) => {
        if (!item.str) return;
        const transform = pdfjs.Util.transform(viewport.transform, item.transform), fontSize = Math.hypot(transform[2], transform[3]);
        const span = document.createElement('span'); span.textContent = item.str; span.style.left = `${transform[4]}px`; span.style.top = `${transform[5] - fontSize}px`; span.style.fontSize = `${fontSize}px`; span.style.fontFamily = item.fontName || 'serif';
        textLayer.append(span);
      });
      pageElement.append(canvas, textLayer); stack.append(pageElement);
    }
  } catch (error) {
    if (renderID !== activePDFRender) return;
    stack.hidden = true; fallback.hidden = false; fallback.src = sourceUrl; toast(`PDF reading layer could not load: ${error.message || error.name}. The original viewer is open instead.`);
  }
}
function setArticle(article) {
  const id = `reading-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  readingTabs.push({ id, article }); activeReadingTab = id; renderReadingTabs(); renderArticle(article);
}
function renderReadingTabs() {
  const container = $('#readingTabs'); container.innerHTML = '';
  readingTabs.forEach((tab) => { const item = document.createElement('div'), open = document.createElement('button'), close = document.createElement('button'); item.className = 'reading-tab'; open.type = close.type = 'button'; open.className = 'reading-tab-open'; open.textContent = tab.article.title || 'Untitled text'; open.setAttribute('aria-selected', String(tab.id === activeReadingTab)); open.addEventListener('click', () => { activeReadingTab = tab.id; renderReadingTabs(); renderArticle(tab.article); }); close.className = 'reading-tab-close'; close.textContent = '×'; close.setAttribute('aria-label', `Close ${tab.article.title || 'reading'}`); close.addEventListener('click', () => { if (tab.article.sourceUrl?.startsWith('blob:')) URL.revokeObjectURL(tab.article.sourceUrl); readingTabs = readingTabs.filter((entry) => entry.id !== tab.id); if (activeReadingTab === tab.id) { const next = readingTabs.at(-1); activeReadingTab = next?.id || null; if (next) renderArticle(next.article); else setView('library'); } renderReadingTabs(); }); item.append(open, close); container.append(item); });
}
function renderArticle({ title, byline, siteName, excerpt, content, leadImage, sourceUrl, kind = 'article' }) {
  $('#articleTitle').textContent = title || 'Untitled text'; $('#articleKicker').textContent = siteName || 'Your reading'; $('#articleMeta').textContent = [byline, excerpt].filter(Boolean).join(' · '); $('#sourceLabel').textContent = sourceUrl && !sourceUrl.startsWith('blob:') ? new URL(sourceUrl).hostname : 'Local document';
  const isPDF = kind === 'pdf'; $('#articleShell').hidden = isPDF; $('#pdfReader').hidden = !isPDF;
  if (isPDF) { if (sourceUrl?.startsWith('blob:')) currentObjectURL = sourceUrl; $('#pdfOpenLink').href = sourceUrl; renderPDFForReader(sourceUrl); }
  else { articleContent.innerHTML = content || '<p>No readable text was returned. Open the original source instead.</p>'; const image = $('#leadImage'), imageElement = $('#leadImageSrc'); if (leadImage) { imageElement.src = leadImage; imageElement.alt = title || 'Article image'; image.hidden = false; } else { image.hidden = true; } }
  setView('reader'); const restored = restoreCalibration(); if (!restored) resetCalibration(); $('#demoRange').value = 60; targetProximity = 0;
  if (!careDemoSeen) $('#careDemo').hidden = false;
  else if (!restored) $('#calibration').hidden = false;
}
function setDemoDistance(cm) { targetProximity = Math.max(-1, Math.min(1, (60 - cm) / 30)); }
function renderProximity() {
  if (!distanceDetectionEnabled) targetProximity = 0;
  if (performance.now() < distancePauseUntil) targetProximity = currentProximity;
  currentProximity += (targetProximity - currentProximity) * .018;
  const closeness = Math.max(0, currentProximity);
  const cm = Math.round(60 - currentProximity * 25); const state = currentProximity < -.22 ? 'roomy' : currentProximity < .33 ? 'comfortable' : currentProximity < .7 ? 'making room' : 'pause invited';
  root.style.setProperty('--p', closeness.toFixed(3)); root.style.setProperty('--scale', (manualScale * (1 - currentProximity * .28)).toFixed(3)); root.style.setProperty('--leading', (manualLeading - currentProximity * .12).toFixed(3)); root.style.setProperty('--paper', highContrast ? '#ffffff' : closeness > .28 ? '#f3eadb' : '#f7f3ec'); $('#distanceText').textContent = cm; $('#postureLabel').textContent = state; body.classList.toggle('too-close', closeness > .78);
  if (closeness > .8 && !toast.closeNotice) { toast('Take a breath. The text will wait for you.'); toast.closeNotice = true; } if (closeness < .7) toast.closeNotice = false; requestAnimationFrame(renderProximity);
}
function updateFaceRatio(faceRatio) {
  latestFaceRatio = faceRatio; if (!distanceDetectionEnabled || !readingRange.comfortable) return;
  const near = readingRange.near || readingRange.comfortable * 1.55, far = readingRange.far || readingRange.comfortable * .75;
  if (faceRatio >= readingRange.comfortable) targetProximity = Math.max(0, Math.min(1, (faceRatio - readingRange.comfortable) / (near - readingRange.comfortable)));
  else targetProximity = -Math.max(0, Math.min(1, (readingRange.comfortable - faceRatio) / (readingRange.comfortable - far)));
}
function restoreCalibration() {
  try { const saved = JSON.parse(localStorage.getItem('proxemic-reading-range')); if (!saved?.comfortable || !saved?.near || !saved?.far) return false; readingRange = saved; calibrationStage = 3; $('#sensorStatus').textContent = 'Your saved personal comfort range is active — local only.'; return true; } catch { return false; }
}
function saveCalibration() { try { localStorage.setItem('proxemic-reading-range', JSON.stringify(readingRange)); } catch { /* Private browsing may block storage. */ } }
function resetCalibration() { readingRange = { far: null, comfortable: null, near: null }; calibrationStage = 0; latestFaceRatio = null; stableFaceRatio = null; stableFaceCenter = null; publishedFaceRatio = null; lastDistanceUpdateAt = 0; updateCalibrationUI(); }
function updateCalibrationUI() {
  const button = $('#confirmDistanceButton'), step = $('#rangeStep'), message = $('#calibrationMessage');
  const states = [
    ['Step 1 of 3 · sit upright, shoulders supported.', 'Save upright position'],
    ['Step 2 of 3 · lean slightly closer to the closest distance where text remains easy to read.', 'Save close limit'],
    ['Step 3 of 3 · lean back into your chair with your torso supported.', 'Save supported-backrest position']
  ];
  step.textContent = states[calibrationStage][0]; button.textContent = states[calibrationStage][1]; button.disabled = !detector; message.textContent = detector ? 'Capture three positions to create a personal comfort range; this is not a medical diagnosis.' : 'Enable camera to calibrate, or use manual controls instead.';
}

async function ensureCameraStream() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access needs localhost. Use Start Local Server.command.');
  if (!cameraStream) cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  return cameraStream;
}
async function ensureVisionRuntime() {
  if (visionRuntime) return visionRuntime;
  const module = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.2/vision_bundle.mjs');
  const vision = await module.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.2/wasm');
  visionRuntime = { ...module, vision };
  return visionRuntime;
}
async function ensureHandDetector() {
  if (handDetector) return handDetector;
  const { HandLandmarker, vision } = await ensureVisionRuntime();
  handDetector = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task', delegate: 'CPU' },
    runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .55, minTrackingConfidence: .5
  });
  return handDetector;
}
function setArrivalStep(step) {
  arrivalStep = Math.max(0, Math.min(3, step));
  document.querySelectorAll('[data-arrival-step]').forEach((stage) => { const active = +stage.dataset.arrivalStep === arrivalStep; stage.hidden = !active; stage.classList.toggle('is-active', active); });
  $('#arrivalProgress').textContent = `${arrivalStep + 1} / 4`;
}
function setGestureGuideStep(step) {
  gestureGuideStep = Math.max(0, Math.min(gestureGuideSteps.length - 1, step));
  const item = gestureGuideSteps[gestureGuideStep];
  $('#gestureGuideImage').src = item.src; $('#gestureGuideImage').alt = item.alt;
  $('#gestureGuideCount').textContent = `${gestureGuideStep + 1} / ${gestureGuideSteps.length}`;
  $('#gestureGuideCaption').textContent = item.label;
  $('#gestureGuidePrevious').disabled = gestureGuideStep === 0;
  $('#gestureGuideNext').textContent = gestureGuideStep === gestureGuideSteps.length - 1 ? 'Continue' : 'Next gesture';
}
async function finishArrival() {
  $('#arrival').classList.add('is-complete'); body.classList.remove('arrival-active'); setView('library');
  if (cameraStream && handDetector) {
    const readerVideo = $('#cameraVideo'); readerVideo.srcObject = cameraStream;
    try { await readerVideo.play(); } catch { /* The reader can still be controlled after its first user gesture. */ }
    handControlEnabled = true; setToolButton($('#handToggle'), true, 'Hand');
  }
}
function advanceArrival() { if (arrivalStep === 1 && gestureGuideStep < gestureGuideSteps.length - 1) { setGestureGuideStep(gestureGuideStep + 1); return; } if (arrivalStep < 3) setArrivalStep(arrivalStep + 1); else finishArrival(); }
function adjustManualScale(amount) {
  manualScale = Math.max(.85, Math.min(1.55, manualScale + amount));
  const value = Math.round(manualScale * 100); $('#fontSizeControl').value = value; $('#fontSizeOutput').textContent = `${value}%`;
}
function drawHandModel(landmarks) {
  const canvas = $('#handModelCanvas'); if (!canvas) return; const context = canvas.getContext('2d'), width = canvas.width, height = canvas.height;
  context.clearRect(0, 0, width, height); context.fillStyle = '#151917'; context.fillRect(0, 0, width, height);
  const points = landmarks.map((point) => ({ x: (1 - point.x) * width, y: point.y * height }));
  const links = [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
  context.strokeStyle = '#f5bd56'; context.lineWidth = 3; context.lineCap = 'round'; links.forEach((chain) => { context.beginPath(); chain.forEach((index, position) => { const point = points[index]; if (!position) context.moveTo(point.x, point.y); else context.lineTo(point.x, point.y); }); context.stroke(); });
  points.forEach((point, index) => { context.beginPath(); context.fillStyle = index === 4 || index === 8 ? '#f7f3ec' : '#f5bd56'; context.arc(point.x, point.y, index === 4 || index === 8 ? 5 : 3.2, 0, Math.PI * 2); context.fill(); });
  const pinch = Math.hypot(landmarks[8].x - landmarks[4].x, landmarks[8].y - landmarks[4].y) < .06;
  $('#cameraMessage').textContent = pinch ? 'OK / pinch gesture detected' : 'Hand model · sweep to move';
}
function handleHandLandmarks(landmarks) {
  if (!landmarks?.length) return;
  const now = performance.now(), index = landmarks[8], thumb = landmarks[4]; lastHandDetectedAt = now; distancePauseUntil = now + 1000; targetProximity = currentProximity;
  drawHandModel(landmarks);
  if (body.classList.contains('arrival-active')) $('#arrival').style.setProperty('--gesture-y', `${Math.round((.5 - index.y) * 34)}px`);
  const pinch = Math.hypot(index.x - thumb.x, index.y - thumb.y) < .06;
  if (handControlEnabled && !body.classList.contains('arrival-active') && pinch) {
    if (zoomPinchY !== null) { const delta = zoomPinchY - index.y; if (Math.abs(delta) > .016) adjustManualScale(delta * 1.1); }
    zoomPinchY = index.y;
  } else zoomPinchY = null;
  if (!lastHandPoint) { lastHandPoint = { x: index.x, y: index.y }; lastHandSampleAt = now; return; }
  if (now - lastHandSampleAt < 120) return;
  const dx = index.x - lastHandPoint.x, dy = index.y - lastHandPoint.y;
  lastHandPoint = { x: index.x, y: index.y }; lastHandSampleAt = now;
  if (now - lastGestureAt < 900) return;
  const indexKnuckle = landmarks[5];
  const pointsLeft = index.x < indexKnuckle.x - .025 && Math.hypot(index.x - indexKnuckle.x, index.y - indexKnuckle.y) > .085;
  if (body.classList.contains('arrival-active') && pointsLeft && !pinch) { lastGestureAt = now; if (arrivalStep === 1) setGestureGuideStep(gestureGuideStep - 1); else setArrivalStep(Math.max(0, arrivalStep - 1)); toast('Point left: previous page'); return; }
  if (body.classList.contains('arrival-active') && pinch) { lastGestureAt = now; advanceArrival(); return; }
  if ((readerDemoActive || libraryDemoActive) && pointsLeft && !pinch) { lastGestureAt = now; if (readerDemoActive) setReaderDemoStep(readerDemoStep - 1); else if (performance.now() >= libraryDemoReadyAt) setLibraryDemoStep(libraryDemoStep - 1); return; }
  if (readerDemoActive && pinch) { lastGestureAt = now; advanceReaderDemo(); return; }
  if (libraryDemoActive && pinch) { if (performance.now() >= libraryDemoReadyAt) { lastGestureAt = now; advanceLibraryDemo(); } return; }
  if (body.classList.contains('arrival-active') && dy > .13) { lastGestureAt = now; advanceArrival(); return; }
  if (body.classList.contains('arrival-active') && dy < -.13) { lastGestureAt = now; if (arrivalStep === 1) setGestureGuideStep(gestureGuideStep - 1); else setArrivalStep(Math.max(0, arrivalStep - 1)); return; }
  if (!handControlEnabled || body.classList.contains('arrival-active') || pinch) return;
  if ($('#readerView').hidden && dy < -.14 && focusProjectStatement()) { lastGestureAt = now; toast('A place to begin.'); return; }
  const scroller = $('#readerView').hidden ? window : ($('#articleShell').hidden ? $('#pdfReader') : $('#articleShell'));
  const scrollByGesture = (top) => scroller === window ? window.scrollBy({ top, behavior: 'smooth' }) : scroller.scrollBy({ top, behavior: 'smooth' });
  const readingHeight = scroller === window ? window.innerHeight : scroller.clientHeight;
  const pageStep = Math.max(160, readingHeight * .70);
  if (dy < -.14) { scrollByGesture(pageStep); lastGestureAt = now; toast('Hand gesture: next section'); }
  else if (dy > .14) { scrollByGesture(-pageStep); lastGestureAt = now; toast('Hand gesture: previous section'); }
  else if (dx > .16) { adjustManualScale(.08); lastGestureAt = now; toast('Hand gesture: text larger'); }
  else if (dx < -.16) { adjustManualScale(-.08); lastGestureAt = now; toast('Hand gesture: text smaller'); }
}
function watchHands() {
  if (!handLoopRunning || !handDetector) return;
  const video = body.classList.contains('arrival-active') ? $('#arrivalVideo') : $('#cameraVideo');
  if (video?.readyState >= 2) {
    const result = handDetector.detectForVideo(video, performance.now());
    const landmarks = result.landmarks?.[0];
    if (landmarks) { handleHandLandmarks(landmarks); if (body.classList.contains('arrival-active')) $('#arrivalGestureStatus').textContent = 'Hand found. Sweep upward when you are ready.'; }
  }
  requestAnimationFrame(watchHands);
}
async function enableHandsForArrival() {
  try {
    $('#arrivalCameraButton').disabled = true; $('#arrivalCameraButton').textContent = 'Preparing camera…';
    const stream = await ensureCameraStream(), video = $('#arrivalVideo'); video.srcObject = stream; await video.play(); video.hidden = false;
    await ensureHandDetector(); if (!handLoopRunning) { handLoopRunning = true; watchHands(); } setArrivalStep(1); toggleAmbient(true);
  } catch (error) { $('#arrivalGestureStatus').textContent = `Camera gesture recognition is unavailable. ${error.message || 'You can continue with the button.'}`; setArrivalStep(1); }
}
async function toggleHandControl() {
  const button = $('#handToggle');
  if (handControlEnabled) { handControlEnabled = false; setToolButton(button, false, 'Hand'); toast('Hand control is off.'); return; }
  try {
    const stream = await ensureCameraStream(), video = $('#cameraVideo'); video.srcObject = stream; await video.play(); $('#cameraPreview').hidden = false;
    await ensureHandDetector(); if (!handLoopRunning) { handLoopRunning = true; watchHands(); } handControlEnabled = true;
    setToolButton(button, true, 'Hand'); toast('Hand control is on. Swipe up or down to move. Pinch and lift to enlarge text.');
  } catch (error) { toast(`Hand control could not start: ${error.message || error.name}`); }
}
function toggleAmbient(forceOn = false) {
  const wantsOn = forceOn || !ambientContext;
  if (!wantsOn && ambientContext) { ambientNodes.forEach((node) => node.disconnect?.()); ambientNodes = []; ambientContext.close(); ambientContext = null; $('#soundToggle').setAttribute('aria-pressed', 'false'); $('#soundToggle').textContent = 'Enable sound'; $('#soundState').textContent = 'Sound is off'; return; }
  if (ambientContext) return;
  const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
  ambientContext = new Context();
  const master = ambientContext.createGain(); master.gain.value = .025; master.connect(ambientContext.destination);
  const oscillator = ambientContext.createOscillator(), undertone = ambientContext.createOscillator(), lfo = ambientContext.createOscillator(), lfoGain = ambientContext.createGain();
  oscillator.type = 'sine'; oscillator.frequency.value = 54; undertone.type = 'triangle'; undertone.frequency.value = 81; lfo.frequency.value = .045; lfoGain.gain.value = 14;
  oscillator.connect(master); undertone.connect(master); lfo.connect(lfoGain); lfoGain.connect(oscillator.frequency); oscillator.start(); undertone.start(); lfo.start(); ambientNodes = [oscillator, undertone, lfo, lfoGain, master];
  $('#soundToggle').setAttribute('aria-pressed', 'true'); $('#soundToggle').textContent = 'Mute sound'; $('#soundState').textContent = 'Ambient sound is on';
}

async function ensureLocalReaderServer() {
  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    if (!response.ok) throw new Error('health check failed');
  } catch {
    throw new Error('The local reader server is not connected. Close any old Reading Room Terminal window, run Start Local Server.command again, then refresh this page.');
  }
}
$('#urlForm').addEventListener('submit', async (event) => { event.preventDefault(); const button = event.submitter, url = $('#urlInput').value.trim(); button.disabled = true; button.textContent = 'Extracting…'; try { await ensureLocalReaderServer(); const response = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) }); const article = await readServerResponse(response); if (!response.ok) throw new Error(article.error || 'Could not extract that page.'); setArticle(article); } catch (error) { toast(error.message); } finally { button.disabled = false; button.innerHTML = 'Make it readable <span>↗</span>'; } });
$('#textImportButton').addEventListener('click', () => { const text = $('#textInput').value.trim(); if (!text) return toast('Paste some text or choose a file first.'); setArticle({ title: 'Personal text', content: safeTextToHTML(text) }); });
$('#fileInput').addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  const extension = file.name.split('.').pop().toLowerCase();
  if (['txt', 'md', 'html', 'htm'].includes(extension)) {
    const source = await file.text(); const content = ['html', 'htm'].includes(extension) ? new DOMParser().parseFromString(source, 'text/html').body.innerHTML : extension === 'md' ? markdownToHTML(source) : safeTextToHTML(source); setArticle({ title: file.name.replace(/\.[^.]+$/, ''), content }); return;
  }
  if (extension === 'pdf') { const localPDF = URL.createObjectURL(file); setArticle({ kind: 'pdf', title: file.name.replace(/\.pdf$/i, ''), siteName: 'Local PDF', sourceUrl: localPDF }); return; }
  if (!['doc', 'docx'].includes(extension)) return toast('Please choose a supported document type.');
  try {
    toast(`Reading ${file.name} locally…`);
    const data = new FormData(); data.append('file', file);
    const response = await fetch('/api/import', { method: 'POST', body: data }); const article = await readServerResponse(response);
    if (!response.ok) throw new Error(article.error || 'Could not read that document.'); setArticle(article);
  } catch (error) { toast(error.message); }
});
document.querySelectorAll('.nav-link').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view))); $('.brand').addEventListener('click', () => setView('library')); $('#newTextButton').addEventListener('click', () => setView('library'));
window.addEventListener('wheel', (event) => { if (libraryFocusAnimating || (event.deltaY > 0 && focusProjectStatement())) event.preventDefault(); }, { passive: false });
window.addEventListener('resize', () => { positionLibraryDemo(); positionReaderDemo(); });
window.addEventListener('scroll', () => { if (libraryDemoActive) requestAnimationFrame(positionLibraryDemo); if (readerDemoActive) requestAnimationFrame(positionReaderDemo); }, { passive: true });
document.addEventListener('keydown', (event) => {
  if (['ArrowDown', 'PageDown', ' '].includes(event.key) && (libraryFocusAnimating || focusProjectStatement())) event.preventDefault();
});
$('#demoRange').addEventListener('input', (event) => { readingRange = { far: null, comfortable: null, near: null }; cameraActive = false; setDemoDistance(+event.target.value); $('#sensorStatus').textContent = 'Demo slider is in control.'; });
$('#skipCameraButton').addEventListener('click', () => { $('#calibration').hidden = true; $('#sensorStatus').textContent = 'Manual controls are in control.'; startReaderDemo(); });
$('#calibrateAgain').addEventListener('click', () => { try { localStorage.removeItem('proxemic-reading-range'); } catch {} resetCalibration(); $('#calibration').hidden = false; });
$('#controlsToggle').addEventListener('click', () => { const panel = $('#manualControls'); panel.hidden = !panel.hidden; $('#controlsToggle').setAttribute('aria-expanded', !panel.hidden); });
const fontStacks = { literata: '"Literata"', atkinson: '"Atkinson Hyperlegible"', source: '"Source Serif 4"' };
$('#fontChoice').addEventListener('change', (event) => root.style.setProperty('--reader-font', fontStacks[event.target.value]));
$('#fontSizeControl').addEventListener('input', (event) => { manualScale = +event.target.value / 100; $('#fontSizeOutput').textContent = `${event.target.value}%`; });
$('#lineHeightControl').addEventListener('input', (event) => { manualLeading = +event.target.value / 100; $('#lineHeightOutput').textContent = manualLeading.toFixed(2); });
$('#contrastChoice').addEventListener('change', (event) => { highContrast = event.target.value === 'high'; });
$('#editTextButton').addEventListener('click', () => { const editing = articleContent.contentEditable !== 'true'; articleContent.contentEditable = editing; $('#articleTitle').contentEditable = editing; $('#editTextButton').setAttribute('aria-pressed', editing); $('#editTextButton').textContent = editing ? 'Finish editing' : 'Edit imported text'; if (editing) articleContent.focus(); });
$('#arrivalCameraButton').addEventListener('click', enableHandsForArrival);
$('#arrivalSkipButton').addEventListener('click', () => setArrivalStep(1));
document.querySelectorAll('.gesture-continue').forEach((button) => button.addEventListener('click', advanceArrival));
$('#gestureGuidePrevious').addEventListener('click', () => setGestureGuideStep(gestureGuideStep - 1));
$('#arrivalEnterButton').addEventListener('click', finishArrival);
$('#soundToggle').addEventListener('click', () => toggleAmbient());
$('#handToggle').addEventListener('click', toggleHandControl);
$('#distanceToggle').addEventListener('click', () => {
  distanceDetectionEnabled = !distanceDetectionEnabled;
  const button = $('#distanceToggle'); setToolButton(button, distanceDetectionEnabled, 'Distance');
  if (!distanceDetectionEnabled) { targetProximity = 0; $('#sensorStatus').textContent = 'Distance sensing is off. Manual controls are active.'; }
  else $('#sensorStatus').textContent = readingRange.comfortable ? 'Personal comfort range is active, local only.' : 'Calibrate your camera or use the demo slider.';
});
$('#distanceDockToggle').addEventListener('click', () => {
  const dock = $('#proximityDock'); dock.hidden = !dock.hidden;
  $('#distanceDockToggle').setAttribute('aria-expanded', String(!dock.hidden));
});
$('#distanceDockClose').addEventListener('click', () => {
  $('#proximityDock').hidden = true; $('#distanceDockToggle').setAttribute('aria-expanded', 'false');
});
$('#libraryDemoNext').addEventListener('click', advanceLibraryDemo);
$('#libraryDemoSkip').addEventListener('click', finishLibraryDemo);
$('#readerDemoNext').addEventListener('click', advanceReaderDemo); $('#readerDemoPrevious').addEventListener('click', () => setReaderDemoStep(readerDemoStep - 1)); $('#readerDemoSkip').addEventListener('click', finishReaderDemo);
$('#careDemoContinue').addEventListener('click', () => { careDemoSeen = true; $('#careDemo').hidden = true; if (!restoreCalibration()) $('#calibration').hidden = false; else startReaderDemo(); });
$('#careDemoManual').addEventListener('click', () => { careDemoSeen = true; $('#careDemo').hidden = true; $('#manualControls').hidden = false; $('#controlsToggle').setAttribute('aria-expanded', 'true'); $('#sensorStatus').textContent = restoreCalibration() ? 'Saved comfort range is active.' : 'Manual controls are active.'; startReaderDemo(); });

function setNoteMode(mode) {
  noteMode = mode;
  document.querySelectorAll('[data-note-mode]').forEach((button) => button.classList.toggle('active', button.dataset.noteMode === mode));
  document.querySelectorAll('[data-note-panel]').forEach((panel) => { panel.hidden = panel.dataset.notePanel !== mode; });
  if (mode === 'quote') captureSelection();
  if (mode === 'highlight') captureHighlightSelection();
}
function captureSelection() {
  const selected = window.getSelection()?.toString().trim() || selectedReadingText;
  if (selected) { quoteDraft = selected; $('#quotePreview').textContent = `“${selected}”`; }
  else if (!quoteDraft) $('#quotePreview').textContent = 'Select a passage in the article, then choose Quote selection.';
  else $('#quotePreview').textContent = `“${quoteDraft}”`;
}
function selectedReadingRange() {
  const selection = window.getSelection(); if (!selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0).cloneRange();
  const node = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  return node?.closest('#articleShell, #pdfCanvasStack') ? range : null;
}
function captureHighlightSelection() {
  const text = window.getSelection()?.toString().trim() || selectedReadingText;
  $('#highlightPreview').textContent = text ? `Ready to highlight: “${text}”` : 'Select a passage in the reading, then add a local highlight.';
}
function applyHighlight() {
  const range = selectedReadingRange() || pendingHighlightRange, text = window.getSelection()?.toString().trim() || selectedReadingText;
  if (!range || !text) return toast('Select a passage in the reading before highlighting it.');
  const id = `reading-highlight-${highlights.length + 1}`;
  let painted = false;
  if (window.Highlight && window.CSS?.highlights) {
    CSS.highlights.set(id, new Highlight(range));
    const rule = document.createElement('style'); rule.textContent = `::highlight(${id}) { background: color-mix(in oklab, #f5bd56 72%, transparent); color: currentColor; }`;
    document.head.append(rule); painted = true;
  } else {
    try { const mark = document.createElement('mark'); mark.className = 'reading-highlight'; range.surroundContents(mark); painted = true; } catch { /* A cross-element selection remains searchable even if the browser cannot wrap it. */ }
  }
  if (!painted) toast('The passage was saved for search, but could not be visually highlighted in this browser.');
  const highlight = { id, text, range, createdAt: new Date().toISOString(), readingTitle: $('#articleTitle').textContent || 'Untitled reading', source: $('#sourceLabel').textContent || 'Local text' };
  highlights.push(highlight); highlightRanges.set(id, range); window.getSelection()?.removeAllRanges(); selectedReadingText = ''; pendingHighlightRange = null; $('#highlightPreview').textContent = `Highlighted: “${text}”`; renderHighlights(); toast('Highlight saved locally.');
}
function focusHighlight(id) {
  const range = highlightRanges.get(id); if (!range) return;
  const node = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
  node?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
}
function renderHighlights() {
  const list = $('#highlightList'); if (!list) return;
  const query = ($('#highlightSearch').value || '').trim().toLowerCase(); list.innerHTML = '';
  const matches = highlights.filter((item) => item.text.toLowerCase().includes(query));
  if (!matches.length) { const item = document.createElement('li'); item.textContent = query ? 'No highlighted passage matches that search.' : 'No highlights yet.'; list.append(item); return; }
  matches.forEach((item) => { const row = document.createElement('li'), button = document.createElement('button'), stamp = document.createElement('small'); button.type = 'button'; button.textContent = `“${item.text}”`; button.addEventListener('click', () => focusHighlight(item.id)); stamp.textContent = new Date(item.createdAt).toLocaleString(); row.append(button, stamp); list.append(row); });
}
function saveCurrentNote() {
  let note = null;
  if (noteMode === 'write') { const text = $('#noteInput').value.trim(); if (!text) return toast('Write a note before saving it.'); note = { type: 'text', content: text }; $('#noteInput').value = ''; }
  if (noteMode === 'quote') { if (!quoteDraft) return toast('Select a passage before saving a quote.'); note = { type: 'quote', content: quoteDraft }; quoteDraft = ''; $('#quotePreview').textContent = 'Select a passage in the article, then choose Quote selection.'; }
  if (noteMode === 'highlight') { applyHighlight(); return; }
  if (noteMode === 'draw') { if (!sketchDirty) return toast('Draw something before saving it.'); note = { type: 'sketch', content: $('#sketchCanvas').toDataURL('image/png') }; clearSketch(); }
  note.createdAt = new Date().toISOString(); note.readingTitle = $('#articleTitle').textContent || 'Untitled reading'; note.source = $('#sourceLabel').textContent || 'Local text';
  savedNotes.push(note); renderNotes(); toast('Note saved locally in this tab.');
}
function renderNotes() {
  const list = $('#notesList'); list.innerHTML = '';
  savedNotes.forEach((note, index) => { const item = document.createElement('li'), stamp = document.createElement('small'); stamp.textContent = new Date(note.createdAt).toLocaleString(); if (note.type === 'sketch') { const image = document.createElement('img'); image.src = note.content; image.alt = `Sketch note ${index + 1}`; item.append(image); } else { const text = document.createElement('p'); text.textContent = note.content; if (note.type === 'quote') text.classList.add('saved-quote'); item.append(text); } item.append(stamp); list.append(item); });
}
function exportNotes() {
  if (!savedNotes.length && !highlights.length) return toast('Save a note or highlight before exporting.');
  const title = $('#articleTitle').textContent || 'Reading notes', source = $('#sourceLabel').textContent || 'Local text', exportedAt = new Date().toLocaleString();
  const entries = [...savedNotes, ...highlights.map((item) => ({ type: 'highlight', content: item.text, createdAt: item.createdAt }))];
  const items = entries.map((note, index) => { const stamp = new Date(note.createdAt).toLocaleString(); const body = note.type === 'sketch' ? `<figure><img src="${note.content}" alt="Sketch note ${index + 1}" /></figure>` : note.type === 'quote' ? `<blockquote>“${escapeHTML(note.content)}”</blockquote>` : note.type === 'highlight' ? `<p><mark>${escapeHTML(note.content)}</mark></p>` : `<p>${escapeHTML(note.content)}</p>`; return `<article><header><span>${note.type === 'highlight' ? 'Highlight' : 'Entry'} ${String(index + 1).padStart(2, '0')}</span><time>${escapeHTML(stamp)}</time></header>${body}</article>`; }).join('');
  const documentHTML = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escapeHTML(title)} notes</title><style>@import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=Special+Elite&display=swap');:root{--ink:#25211d;--paper:#f3ead8;--rule:#9e8e78;--red:#a94632}*{box-sizing:border-box}body{max-width:48rem;margin:0 auto;padding:4rem 2rem;background:var(--paper);color:var(--ink);font:18px/1.65 'Courier Prime',monospace;background-image:radial-gradient(rgba(37,33,29,.08) .7px,transparent .7px);background-size:11px 11px}main{padding:2rem;border:1px solid var(--rule);box-shadow:8px 8px 0 rgba(37,33,29,.13)}h1{margin:0;font:42px/1.1 'Special Elite',serif}h2{margin:.5rem 0 2rem;font-size:16px;font-weight:400}article{padding:1.5rem 0;border-top:1px dashed var(--rule)}article header{display:flex;justify-content:space-between;gap:1rem;color:var(--red);font-size:13px}p{white-space:pre-wrap}blockquote{margin:1rem 0;padding-left:1rem;border-left:3px solid var(--red);font-style:italic}figure{margin:1rem 0}img{max-width:100%;border:1px solid var(--rule)}footer{margin-top:3rem;padding-top:1rem;border-top:1px solid var(--rule);font-size:13px;color:#5f554a}</style><main><header><h1>Reading log</h1><h2>${escapeHTML(title)}<br>${escapeHTML(source)}</h2></header>${items}<footer>Exported ${escapeHTML(exportedAt)} from Reading Room. Notes stay local until this file is saved.</footer></main></html>`;
  const url = URL.createObjectURL(new Blob([documentHTML], { type: 'text/html' })), link = document.createElement('a'); link.href = url; link.download = `${title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'reading'}-notes.html`; link.click(); URL.revokeObjectURL(url);
}
function setupSketchCanvas() {
  const canvas = $('#sketchCanvas'), context = canvas.getContext('2d'); context.lineCap = 'round'; context.lineJoin = 'round'; context.strokeStyle = getComputedStyle(root).getPropertyValue('--color-ink').trim() || '#191815'; context.lineWidth = 3;
  const pointFor = (event) => { const box = canvas.getBoundingClientRect(); return { x: (event.clientX - box.left) * (canvas.width / box.width), y: (event.clientY - box.top) * (canvas.height / box.height) }; };
  canvas.addEventListener('pointerdown', (event) => { drawing = true; canvas.setPointerCapture(event.pointerId); const point = pointFor(event); context.beginPath(); context.moveTo(point.x, point.y); });
  canvas.addEventListener('pointermove', (event) => { if (!drawing) return; const point = pointFor(event); context.lineTo(point.x, point.y); context.stroke(); sketchDirty = true; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => canvas.addEventListener(type, () => { drawing = false; }));
}
function clearSketch() { const canvas = $('#sketchCanvas'); canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); sketchDirty = false; }
document.addEventListener('selectionchange', () => {
  const selection = window.getSelection(), text = selection?.toString().trim(); if (!text || !selection?.anchorNode) return;
  const anchor = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
  if (anchor?.closest('#articleShell, #pdfCanvasStack')) { selectedReadingText = text; pendingHighlightRange = selection.getRangeAt(0).cloneRange(); if (noteMode === 'highlight') captureHighlightSelection(); }
});
$('#notesToggle').addEventListener('click', () => { const panel = $('#notesPanel'); panel.hidden = !panel.hidden; $('#notesToggle').setAttribute('aria-expanded', String(!panel.hidden)); });
$('#notesClose').addEventListener('click', () => { $('#notesPanel').hidden = true; $('#notesToggle').setAttribute('aria-expanded', 'false'); });
document.querySelectorAll('[data-note-mode]').forEach((button) => button.addEventListener('click', () => setNoteMode(button.dataset.noteMode)));
$('#captureQuoteButton').addEventListener('click', captureSelection); $('#applyHighlightButton').addEventListener('click', applyHighlight); $('#highlightSearch').addEventListener('input', renderHighlights); $('#saveNoteButton').addEventListener('click', saveCurrentNote); $('#exportNotesButton').addEventListener('click', exportNotes); $('#clearSketchButton').addEventListener('click', clearSketch); setupSketchCanvas(); renderHighlights();
function makePanelDraggable(panelSelector, handleSelector = panelSelector) {
  const panel = $(panelSelector), handle = panel?.querySelector(handleSelector) || panel; if (!panel || !handle) return;
  let active = false, start = null, offset = { x: 0, y: 0 };
  handle.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button, input, textarea, select, a, canvas')) return;
    active = true; start = { x: event.clientX, y: event.clientY }; handle.setPointerCapture?.(event.pointerId); panel.classList.add('is-dragging');
  });
  handle.addEventListener('pointermove', (event) => {
    if (!active) return; const next = { x: offset.x + event.clientX - start.x, y: offset.y + event.clientY - start.y };
    panel.style.translate = `${next.x}px ${next.y}px`;
  });
  const finish = (event) => { if (!active) return; offset = { x: offset.x + event.clientX - start.x, y: offset.y + event.clientY - start.y }; active = false; panel.classList.remove('is-dragging'); };
  handle.addEventListener('pointerup', finish); handle.addEventListener('pointercancel', finish);
}
makePanelDraggable('#cameraPreview'); makePanelDraggable('#notesPanel', 'header'); makePanelDraggable('#manualControls'); makePanelDraggable('#proximityDock', 'header'); makePanelDraggable('.calibration-card'); makePanelDraggable('.care-demo-card');
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) return toast('Camera access needs localhost. Use Start Local Server.command.');
  const message = $('#calibrationMessage'); $('#startCameraButton').disabled = true; $('#startCameraButton').textContent = 'Starting…';
  try {
    const stream = await ensureCameraStream();
    const video = $('#cameraVideo'); video.srcObject = stream; await video.play(); $('#cameraPreview').hidden = false; $('#cameraMessage').textContent = 'Looking for a face…';
    const { FaceDetector, vision } = await ensureVisionRuntime();
    detector = await FaceDetector.createFromOptions(vision, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite', delegate: 'CPU' }, runningMode: 'VIDEO', minDetectionConfidence: .45 });
    cameraActive = true; $('#startCameraButton').textContent = 'Camera ready'; updateCalibrationUI(); message.textContent = 'Face detection is ready. Start upright, then capture your close and supported-backrest positions.'; watchFace();
    ensureHandDetector().then(() => { if (!handLoopRunning) { handLoopRunning = true; watchHands(); } }).catch(() => {});
  } catch (error) { $('#cameraMessage').textContent = 'Camera on; face detection unavailable'; $('#startCameraButton').disabled = false; $('#startCameraButton').textContent = 'Try camera again'; message.textContent = `Camera preview started, but face detection could not load: ${error.message || error.name || 'browser error'}. Use the demo slider or try again.`; }
}
function watchFace() {
  if (!cameraActive || !detector) return;
  const video = $('#cameraVideo'), now = performance.now();
  if (video.readyState >= 2) {
    if (now < distancePauseUntil) {
      $('#cameraMessage').textContent = 'Hand gesture detected. Distance sensing is paused.';
    } else {
      const detections = detector.detectForVideo(video, now).detections || [];
      const candidates = detections.map((item) => item.boundingBox).filter((box) => {
        const aspect = box.width / Math.max(1, box.height); return aspect > .58 && aspect < 1.7 && box.width > video.videoWidth * .09;
      });
      const box = candidates.sort((a, b) => {
        if (!stableFaceCenter) return b.width * b.height - a.width * a.height;
        const distance = (candidate) => Math.hypot((candidate.originX + candidate.width / 2) / video.videoWidth - stableFaceCenter.x, (candidate.originY + candidate.height / 2) / video.videoHeight - stableFaceCenter.y);
        return distance(a) - distance(b);
      })[0];
      if (box) {
        const center = { x: (box.originX + box.width / 2) / video.videoWidth, y: (box.originY + box.height / 2) / video.videoHeight }, rawRatio = box.width / video.videoWidth;
        const jump = stableFaceCenter ? Math.hypot(center.x - stableFaceCenter.x, center.y - stableFaceCenter.y) : 0;
        if (jump < .22 || now - lastFaceAt > 1200) {
          const limited = stableFaceRatio ? Math.max(stableFaceRatio * .96, Math.min(stableFaceRatio * 1.04, rawRatio)) : rawRatio;
          stableFaceRatio = stableFaceRatio ? stableFaceRatio + (limited - stableFaceRatio) * .08 : rawRatio;
          stableFaceCenter = center; lastFaceAt = now; latestFaceRatio = stableFaceRatio;
          const changedEnough = !publishedFaceRatio || Math.abs(stableFaceRatio - publishedFaceRatio) / publishedFaceRatio > .025;
          if (changedEnough && now - lastDistanceUpdateAt > 280) { updateFaceRatio(stableFaceRatio); publishedFaceRatio = stableFaceRatio; lastDistanceUpdateAt = now; }
          $('#cameraMessage').textContent = readingRange.comfortable ? `${Math.round((latestFaceRatio / readingRange.comfortable) * 100)}% of upright position` : 'Face found';
        }
      }
    }
  }
  requestAnimationFrame(watchFace);
}
$('#startCameraButton').addEventListener('click', startCamera);
$('#confirmDistanceButton').addEventListener('click', () => {
  if (!latestFaceRatio) return toast('Let the camera find your face before saving this position.');
  if (calibrationStage === 0) readingRange.comfortable = latestFaceRatio;
  if (calibrationStage === 1) { if (latestFaceRatio <= readingRange.comfortable * 1.05) return toast('Move a little closer before saving your close limit.'); readingRange.near = latestFaceRatio; }
  if (calibrationStage === 2) { if (latestFaceRatio >= readingRange.comfortable * .95) return toast('Lean back into your chair before saving your supported position.'); readingRange.far = latestFaceRatio; }
  calibrationStage += 1;
  if (calibrationStage === 3) { saveCalibration(); $('#calibration').hidden = true; $('#sensorStatus').textContent = 'Personal comfort range is active — local only.'; startReaderDemo(); return; }
  updateCalibrationUI();
});
function exitGazeZoom() { $('#readerView').classList.remove('gaze-zoom'); gazeZoomDismissedUntil = performance.now() + 5000; }
function handleGaze(data) {
  if (!gazeEnabled || !data) return;
  const now = performance.now();
  if (data.y > window.innerHeight * .82) {
    gazeLowSince ??= now;
    const scroller = $('#articleShell').hidden ? $('#pdfReader') : $('#articleShell');
    if (now - gazeLowSince > 750 && now - lastGazeScroll > 45) { scroller.scrollBy({ top: 10, behavior: 'smooth' }); lastGazeScroll = now; }
  } else gazeLowSince = null;
  if (currentProximity > .7 && now > gazeZoomDismissedUntil && !$('#articleShell').hidden) {
    const box = $('#articleShell').getBoundingClientRect();
    const centerLine = window.innerHeight / 2;
    root.style.setProperty('--gaze-x', '50%');
    root.style.setProperty('--gaze-y', `${Math.max(0, Math.min(100, ((centerLine - box.top) / box.height) * 100))}%`);
    $('#readerView').classList.add('gaze-zoom');
  }
}
let gazeCalibrated = false, gazeCalibrationStep = 0;
const gazePoints = [[50,50],[20,24],[80,24],[20,76],[80,76]];
function positionGazePoint() { const point = gazePoints[gazeCalibrationStep], button = $('#gazeCalibrationPoint'); button.style.left = `${point[0]}%`; button.style.top = `${point[1]}%`; $('#gazeCalibrationCopy').textContent = `Calibration ${gazeCalibrationStep + 1} / ${gazePoints.length}: look at the dot, then click it once.`; }
function beginGazeCalibration() { gazeCalibrationStep = 0; $('#gazeCalibration').hidden = false; positionGazePoint(); }
function completeGazeCalibration() { gazeCalibrated = true; $('#gazeCalibration').hidden = true; gazeEnabled = true; setToolButton($('#gazeToggle'), true, 'Gaze'); toast('Gaze reading is calibrated. Look near the lower edge of the reading panel to scroll.'); }
async function toggleGazeReading() {
  const button = $('#gazeToggle');
  if (gazeEnabled) { gazeEnabled = false; setToolButton(button, false, 'Gaze'); exitGazeZoom(); window.webgazer?.pause?.(); return; }
  if (!window.webgazer) return toast('WebGazer did not load. Check your internet connection and refresh.');
  try {
    window.saveDataAcrossSessions = false;
    window.webgazer.setGazeListener(handleGaze).begin();
    ['showVideoPreview', 'showPredictionPoints', 'showFaceOverlay', 'showFaceFeedbackBox'].forEach((method) => window.webgazer[method]?.(false));
    beginGazeCalibration(); toast('Set five gaze points before gaze reading begins.');
  } catch (error) { toast(`WebGazer could not start: ${error.message || error.name}`); }
}
$('#gazeCalibrationPoint').addEventListener('click', (event) => { window.webgazer?.recordScreenPosition?.(event.clientX, event.clientY, 'click'); gazeCalibrationStep += 1; if (gazeCalibrationStep >= gazePoints.length) completeGazeCalibration(); else positionGazePoint(); });
$('#gazeCalibrationSkip').addEventListener('click', completeGazeCalibration);
$('#gazeToggle').addEventListener('click', toggleGazeReading);
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') exitGazeZoom(); });
renderProximity();
