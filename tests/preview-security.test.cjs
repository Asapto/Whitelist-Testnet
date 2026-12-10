const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createPreviewServer,CSP}=require('../tools/preview.cjs');
test('Aperçu HTTP : CSP stricte, méthodes limitées et fichiers sensibles refusés',async()=>{
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'ocadre-preview-'));
 fs.writeFileSync(path.join(fixture,'index.html'),'<!DOCTYPE html><h1>Public</h1>');
 fs.writeFileSync(path.join(fixture,'.env'),'PRIVATE_TEST_SENTINEL');
 fs.writeFileSync(path.join(fixture,'README.md'),'PRIVATE_TEST_SENTINEL');
 const server=createPreviewServer(fixture);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  let r=await fetch(base);assert.equal(r.status,200);assert.equal(r.headers.get('content-security-policy'),CSP);
  assert.match(CSP,/script-src 'self';/);assert.match(CSP,/script-src-attr 'none'/);assert.doesNotMatch(CSP,/unsafe-eval/);
  assert.equal(r.headers.get('x-frame-options'),'DENY');assert.equal(r.headers.get('cache-control'),'no-store');
  r=await fetch(base,{method:'HEAD'});assert.equal(r.status,200);assert.equal(await r.text(),'');
  r=await fetch(base,{method:'POST',body:'{}'});assert.equal(r.status,405);assert.equal(r.headers.get('allow'),'GET, HEAD');
  for(const name of ['/.env','/README.md','/%00.html','/%E0%A4%A']){r=await fetch(base+name);assert.ok(r.status>=400);assert.doesNotMatch(await r.text(),/PRIVATE_TEST_SENTINEL/);}
  r=await fetch(base+'/api/auth/web/session');assert.equal(r.status,503);assert.match((await r.json()).message,/aperçu/);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(fixture,{recursive:true,force:true});}
});
test('Les pages publiques ne contiennent plus de JavaScript ou de gestionnaires inline',()=>{
 const root=path.resolve(__dirname,'../web');
 for(const name of fs.readdirSync(root).filter(x=>x.endsWith('.html'))){
  const html=fs.readFileSync(path.join(root,name),'utf8');
  // Seule exception : un bloc de données structurées (JSON-LD), qui n'est pas exécuté ; il doit être du JSON valide.
  const ld=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  for(const block of html.matchAll(ld))assert.doesNotThrow(()=>JSON.parse(block[1]),name);
  assert.doesNotMatch(html.replace(ld,''),/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i,name);
  assert.doesNotMatch(html,/<[^>]*\son(?:load|error|click|submit|focus|mouseover)\s*=/i,name);
 }
});
