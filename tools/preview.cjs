const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const CSP=["default-src 'self'","base-uri 'self'","object-src 'none'","frame-ancestors 'none'","script-src 'self'","script-src-attr 'none'","style-src 'self' 'unsafe-inline' https://fonts.googleapis.com","font-src 'self' https://fonts.gstatic.com","img-src 'self' data:","connect-src 'self'","frame-src https://www.google.com","form-action 'self'"].join('; ');

/** Local preview, deliberately limited to public web assets and loopback. */
function createPreviewServer(rootDir = path.resolve(__dirname,'../web')) {
  const root=fs.realpathSync(rootDir);
  // Use platform path semantics, including Windows case-insensitivity, for both checks.
  const isPublicChild=(candidate)=>{
    const relative=path.relative(root,candidate);
    return relative!==''&&relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative);
  };
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Content-Security-Policy',CSP);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cache-Control','no-store');
    if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');res.writeHead(405).end();return;}
    if(!req.url||req.url.length>4096){res.writeHead(414).end();return;}
    let url,decoded;
    try {url=new URL(req.url,'http://localhost');decoded=decodeURIComponent(url.pathname);}catch(_){res.writeHead(400).end();return;}
    if(decoded.includes('\0')||decoded.split(/[\\/]/).some(s=>s.startsWith('.'))){res.writeHead(403).end();return;}
    if(url.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json; charset=utf-8'}).end(req.method==='HEAD'?undefined:JSON.stringify({message:'Cet aperçu montre le site. Démarrez le serveur commun pour vous connecter à votre compte.'}));return;}
    const file=path.resolve(root,'.'+(decoded==='/'?'/index.html':decoded));
    const extension=path.extname(file).toLowerCase();
    if(!isPublicChild(file)||!types[extension]){res.writeHead(404).end();return;}
    try {
      const actual=await fs.promises.realpath(file);
      if(!isPublicChild(actual)){res.writeHead(403).end();return;}
      const stat=await fs.promises.stat(actual);
      if(!stat.isFile()||stat.size>10*1024*1024){res.writeHead(404).end();return;}
      res.setHeader('Content-Type',types[extension]);res.setHeader('Content-Length',stat.size);
      if(req.method==='HEAD'){res.writeHead(200).end();return;}
      const stream=fs.createReadStream(actual);
      stream.on('error',()=>{if(!res.headersSent)res.writeHead(500);res.end();});
      stream.pipe(res);
    }catch(_){res.writeHead(404).end('Page introuvable');}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  return server;
}
module.exports={createPreviewServer,CSP};
if(require.main===module){
  require('./launch-preview.cjs').runCli();
}
