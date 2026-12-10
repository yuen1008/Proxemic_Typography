const express = require('express');
const { JSDOM } = require('jsdom');
const { Readability } = require('@mozilla/readability');
const sanitizeHtml = require('sanitize-html');
const path = require('path');
const multer = require('multer');
const mammoth = require('mammoth');
const WordExtractor = require('word-extractor');
const fs = require('fs/promises');
const os = require('os');
const crypto = require('crypto');
const app = express();
app.use((request, response, next) => {
  if (/\.(?:html|css|js|glsl)$/i.test(request.path) || request.path === '/') response.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '20kb' }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });
// Serve only the reader assets—not the rest of the Desktop project folder.
app.get('/api/health', (_request, response) => response.json({ ok: true }));
app.get('/api/pdf', async (request, response) => {
  try {
    const url = allowedURL(request.query.url);
    const page = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (local Reading Room; PDF viewer)' }, signal: AbortSignal.timeout(20000) });
    if (!page.ok) throw new Error(`The PDF source returned ${page.status}.`);
    const bytes = Buffer.from(await page.arrayBuffer());
    response.type('application/pdf').set('Cache-Control', 'no-store').send(bytes);
  } catch (error) { response.status(400).json({ error: error.message || 'Could not open this PDF.' }); }
});
app.get(['/', '/index.html'], (_request, response) => response.sendFile(path.join(__dirname, 'index.html')));
app.get('/style.css', (_request, response) => response.sendFile(path.join(__dirname, 'style.css')));
app.get('/overrides.css', (_request, response) => response.sendFile(path.join(__dirname, 'overrides.css')));
app.get('/gaze.css', (_request, response) => response.sendFile(path.join(__dirname, 'gaze.css')));
app.get('/hallmark.css', (_request, response) => response.sendFile(path.join(__dirname, 'hallmark.css')));
app.get('/handsfree.css', (_request, response) => response.sendFile(path.join(__dirname, 'handsfree.css')));
app.use('/assets', express.static(path.join(__dirname, 'assets'), { cacheControl: false }));
app.get('/script.js', (_request, response) => response.sendFile(path.join(__dirname, 'script.js')));
app.get('/gesture-guide.glsl', (_request, response) => response.type('text/plain').sendFile(path.join(__dirname, 'gesture-guide.glsl')));
function allowedURL(value) { const url = new URL(value); if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Please enter a public http or https URL.'); if (['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(url.hostname)) throw new Error('Local network addresses are not supported.'); return url; }
function cleanContent(content, baseURL) { const dom = new JSDOM(`<body>${content}</body>`, { url: baseURL }); dom.window.document.querySelectorAll('img').forEach((image) => { if (image.getAttribute('src')) image.src = new URL(image.getAttribute('src'), baseURL).href; }); return sanitizeHtml(dom.window.document.body.innerHTML, { allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'figure', 'figcaption', 'h1', 'h2']), allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'title'], '*': ['class'] }, allowedSchemes: ['http', 'https', 'data'] }); }
function plainTextHTML(value) { return value.trim().split(/\n\s*\n/).filter(Boolean).map((paragraph) => `<p>${sanitizeHtml(paragraph, { allowedTags: [], allowedAttributes: {} }).replace(/\n/g, '<br>')}</p>`).join(''); }
app.post('/api/extract', async (request, response) => { try { const url = allowedURL(request.body?.url); const page = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (local Reading Room; Readability)' }, signal: AbortSignal.timeout(15000) }); if (!page.ok) throw new Error(`The page returned ${page.status}.`); const resolvedURL = page.url || url.href; const isPDF = page.headers.get('content-type')?.includes('application/pdf') || /\.pdf(?:$|[?#])/i.test(resolvedURL); if (isPDF) { await page.body?.cancel(); return response.json({ kind: 'pdf', title: decodeURIComponent(path.basename(new URL(resolvedURL).pathname)) || 'PDF document', siteName: new URL(resolvedURL).hostname, sourceUrl: resolvedURL }); } const html = await page.text(); const dom = new JSDOM(html, { url: resolvedURL }); const article = new Readability(dom.window.document).parse(); if (!article?.content) throw new Error('Could not identify the article text on this page. Try pasting text or opening the original source instead.'); const leadImage = dom.window.document.querySelector('meta[property="og:image"]')?.content; response.json({ kind: 'article', title: article.title || new URL(resolvedURL).hostname, byline: article.byline, siteName: article.siteName || new URL(resolvedURL).hostname, excerpt: article.excerpt, content: cleanContent(article.content, resolvedURL), leadImage, sourceUrl: resolvedURL }); } catch (error) { response.status(400).json({ error: error.message || 'Could not extract this page.' }); } });
app.post('/api/import', upload.single('file'), async (request, response) => {
  try {
    if (!request.file) throw new Error('Choose a document first.');
    const extension = path.extname(request.file.originalname).toLowerCase();
    const title = path.basename(request.file.originalname, extension);
    let content;
    if (extension === '.pdf') throw new Error('PDF files are displayed directly in the browser and should not be sent to the extraction server.');
    else if (extension === '.docx') {
      const result = await mammoth.convertToHtml({ buffer: request.file.buffer }, { convertImage: mammoth.images.inline((image) => image.read('base64').then((data) => ({ src: `data:${image.contentType};base64,${data}` }))) });
      content = cleanContent(result.value, 'http://localhost');
    } else if (extension === '.doc') {
      const temporaryPath = path.join(os.tmpdir(), `reading-room-${crypto.randomUUID()}.doc`);
      await fs.writeFile(temporaryPath, request.file.buffer);
      try { const document = await new WordExtractor().extract(temporaryPath); content = plainTextHTML(document.getBody()); } finally { await fs.rm(temporaryPath, { force: true }); }
    } else throw new Error('Supported files are PDF, DOC, and DOCX.');
    if (!content) throw new Error('No readable text was found in this document.');
    response.json({ title, siteName: 'Local document', content });
  } catch (error) { response.status(400).json({ error: error.message || 'Could not read this document.' }); }
});
app.use((error, _request, response, _next) => response.status(400).json({ error: error.message || 'The local reader could not process this file.' }));
app.listen(4173, '127.0.0.1', () => console.log('Reading Room is running at http://127.0.0.1:4173'));
