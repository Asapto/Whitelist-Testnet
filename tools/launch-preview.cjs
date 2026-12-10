const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { createPreviewServer, CSP } = require('./preview.cjs');

const DEFAULT_ROOT = path.resolve(__dirname, '../web');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');

// Reuse also works with a preview started before this launcher was installed.
// A port being open is insufficient: compare the exact local home page and the
// server's security headers. Redirects and oversized responses are never accepted.
function isProjectPreview(port, rootDir, timeoutMs = 2000) {
  const expected = fs.readFileSync(path.join(rootDir, 'index.html'));
  return new Promise(resolve => {
    let settled = false, deadline;
    const finish = value => { if (!settled) { settled = true; clearTimeout(deadline); resolve(value); } };
    const request = http.get({ hostname: '127.0.0.1', port, path: '/', timeout: timeoutMs,
      headers: { Accept: 'text/html', 'Accept-Encoding': 'identity', Connection: 'close' } }, response => {
      if (response.statusCode !== 200 || response.headers['content-security-policy'] !== CSP ||
          response.headers['x-content-type-options'] !== 'nosniff' || response.headers['x-frame-options'] !== 'DENY' ||
          !/^text\/html(?:;|$)/i.test(response.headers['content-type'] || '')) {
        response.destroy(); finish(false); return;
      }
      const chunks = []; let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > expected.length) { response.destroy(); finish(false); return; }
        chunks.push(chunk);
      });
      response.on('end', () => finish(size === expected.length && digest(Buffer.concat(chunks)) === digest(expected)));
      response.on('error', () => finish(false));
      response.on('aborted', () => finish(false));
    });
    request.on('timeout', () => { request.destroy(); finish(false); });
    request.on('error', () => finish(false));
    deadline = setTimeout(() => { request.destroy(); finish(false); }, timeoutMs);
  });
}

async function startOrReusePreview({ port = 8080, rootDir = DEFAULT_ROOT, timeoutMs = 2000 } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Port d’aperçu invalide : utilisez un entier entre 1 et 65535.');
  const server = createPreviewServer(rootDir);
  try {
    await new Promise((resolve, reject) => {
      const failed = error => reject(error);
      server.once('error', failed);
      server.listen(port, '127.0.0.1', () => { server.removeListener('error', failed); resolve(); });
    });
    return { reused: false, server, port: server.address().port, url: `http://localhost:${server.address().port}/` };
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    if (await isProjectPreview(port, rootDir, timeoutMs)) return { reused: true, server: null, port, url: `http://localhost:${port}/` };
    throw new Error(`Le port ${port} est occupé par un autre service ou un aperçu qui n’a pas pu être identifié. Aucun navigateur n’a été ouvert. Fermez ce service vous-même, ou choisissez un autre port avec PREVIEW_PORT.`);
  }
}

function openDefaultBrowser(url) {
  // Only a URL constructed from the validated loopback port reaches this call.
  const command = process.platform === 'win32' ? 'cmd.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/d', '/c', 'start', '', url] : [url];
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, detached: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
}

async function launchPreview({ open = false, openBrowser = openDefaultBrowser, log = console.log, ...options } = {}) {
  const preview = await startOrReusePreview(options);
  log(`${preview.reused ? 'Aperçu O’Cadre déjà démarré, instance réutilisée' : 'Aperçu O’Cadre prêt'} : ${preview.url}`);
  if (!preview.reused) log('Ctrl+C pour arrêter. Comptes et commandes : démarrer server/ (voir README).');
  if (open) {
    try { await openBrowser(preview.url); }
    catch (_) { log(`Le navigateur n’a pas pu être ouvert automatiquement. Ouvrez ${preview.url}`); }
  }
  return preview;
}

function runCli() {
  const port = Number(process.env.PREVIEW_PORT || 8080);
  launchPreview({ port, open: process.argv.includes('--open') }).catch(error => {
    console.error(`Impossible de lancer l’aperçu : ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { isProjectPreview, startOrReusePreview, launchPreview, runCli };
if (require.main === module) runCli();
