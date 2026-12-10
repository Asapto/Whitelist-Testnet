const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { launchPreview, isProjectPreview } = require('../tools/launch-preview.cjs');
const { CSP } = require('../tools/preview.cjs');

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ocadre-launcher-'));
  fs.writeFileSync(path.join(root, 'index.html'), '<!DOCTYPE html><h1>O’Cadre test</h1>');
  return root;
}
const close = server => new Promise(resolve => server.close(resolve));

test('Aperçu : ouverture après disponibilité, puis réutilisation sans deuxième serveur', async () => {
  const rootDir = fixture(); let server; const opened = []; const logs = [];
  const openBrowser = async url => {
    const response = await fetch(url.replace('localhost', '127.0.0.1'));
    assert.equal(response.status, 200); opened.push(url);
  };
  try {
    const first = await launchPreview({ port: 0, rootDir, open: true, openBrowser, log: message => logs.push(message) });
    server = first.server; assert.equal(first.reused, false);
    assert.equal(server.address().address, '127.0.0.1'); assert.equal(opened.length, 1);
    const second = await launchPreview({ port: first.port, rootDir, open: true, openBrowser, log: message => logs.push(message) });
    assert.equal(second.reused, true); assert.equal(second.server, null); assert.equal(second.url, first.url);
    assert.equal(opened.length, 2); assert.ok(logs.some(message => /réutilisée/.test(message)));
    const third = await launchPreview({ port: first.port, rootDir, openBrowser, log() {} });
    assert.equal(third.reused, true); assert.equal(opened.length, 2);
  } finally { if (server) await close(server); fs.rmSync(rootDir, { recursive: true, force: true }); }
});

test('Autre service : refus même avec les mêmes en-têtes, aucun navigateur ouvert ni processus arrêté', async () => {
  const rootDir = fixture(); let opened = false;
  const other = http.createServer((_, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP,
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' });
    response.end('<!DOCTYPE html><h1>Other app test</h1>');
  });
  await new Promise(resolve => other.listen(0, '127.0.0.1', resolve)); const port = other.address().port;
  try {
    await assert.rejects(launchPreview({ port, rootDir, open: true, openBrowser() { opened = true; }, log() {} }), /autre service/);
    assert.equal(opened, false); assert.equal(other.listening, true);
    assert.match(await (await fetch(`http://127.0.0.1:${port}/`)).text(), /Other app/);
  } finally { await close(other); fs.rmSync(rootDir, { recursive: true, force: true }); }
});

test('Identification : réponse lente ou trop volumineuse rejetée sans attendre indéfiniment', async () => {
  const rootDir = fixture(); let oversized = false;
  const other = http.createServer((_, response) => {
    if (!oversized) return;
    response.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': CSP,
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' });
    response.end('x'.repeat(1000));
  });
  await new Promise(resolve => other.listen(0, '127.0.0.1', resolve)); const port = other.address().port;
  try {
    assert.equal(await isProjectPreview(port, rootDir, 80), false);
    oversized = true; assert.equal(await isProjectPreview(port, rootDir, 1000), false);
  } finally { await close(other); fs.rmSync(rootDir, { recursive: true, force: true }); }
});
