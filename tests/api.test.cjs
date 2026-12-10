const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const session={user:{id:'fixture-user',name:'Camille Test'},csrfToken:'fixture-csrf-token-32-characters-long'};
const response=(data,ok=true,status=200)=>({ok,status,json:async()=>data});
function client(handler, {protocol='http:', config, restored=null, legacy=false}={}) {
 const events=[],calls=[],data=new Map(legacy?[['ocadre-session','{"token":"old-jwt"}']]:[]),local=new Map(legacy?[['ocadre-session','{"token":"old-jwt"}']]:[]);
 const storage=m=>({getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 const context={window:{OCADRE_CONFIG:config,dispatchEvent:e=>events.push(e.type),addEventListener:()=>{}},location:{protocol,href:'http://localhost:3000/compte.html'},sessionStorage:storage(data),localStorage:storage(local),CustomEvent:class{constructor(type){this.type=type;}},URL,AbortController,setTimeout,clearTimeout,TypeError};
 context.fetch=async (url,options)=>{calls.push({url,options});if(url==='/api/auth/web/session')return restored?response(restored):response({message:'Session absente'},false,401);return handler(url,options);};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/assets/js/api.js'),'utf8'),context);
 return {api:context.window.OcadreAPI,events,calls,data,local};
}
test('Session cookie restaurée, JWT ancien effacé et CSRF uniquement en mémoire',async()=>{
 const x=client(async()=>response({items:[]}),{restored:session,legacy:true});await x.api.ready;
 assert.equal(x.api.isAuthenticated(),true);assert.equal(x.api.getSession().user.id,session.user.id);
 assert.equal(x.api.getSession().token,undefined);assert.equal(x.data.size,0);assert.equal(x.local.size,0);
 await x.api.request('/favorites/reine',{method:'PUT',body:{test:1}});
 const call=x.calls.at(-1);assert.equal(call.url,'/api/favorites/reine');assert.equal(call.options.headers.Authorization,undefined);assert.equal(call.options.headers['X-CSRF-Token'],session.csrfToken);assert.equal(call.options.headers['X-Ocadre-Web'],'1');assert.equal(call.options.credentials,'same-origin');assert.equal(call.options.mode,'same-origin');assert.equal(call.options.redirect,'error');assert.equal(call.options.cache,'no-store');
 await x.api.request('/favorites');assert.equal(x.calls.at(-1).options.headers['X-CSRF-Token'],undefined);
});
test('Déconnexion confirmée côté serveur avec CSRF avant effacement de la session',async()=>{
 const x=client(async()=>response({success:true}),{restored:session});await x.api.ready;await x.api.logout();
 assert.equal(x.calls.at(-1).url,'/api/auth/web/logout');assert.equal(x.calls.at(-1).options.method,'POST');assert.equal(x.calls.at(-1).options.headers['X-CSRF-Token'],session.csrfToken);assert.equal(x.api.isAuthenticated(),false);
});
test('Un échec de déconnexion ne prétend pas avoir fermé la session serveur',async()=>{
 const x=client(async()=>response({message:'Service indisponible'},false,503),{restored:session});await x.api.ready;await assert.rejects(x.api.logout(),/Service indisponible/);assert.equal(x.api.isAuthenticated(),true);
});
test('Session expirée : état local effacé et message serveur conservé',async()=>{
 const x=client(async()=>response({message:'Session expirée'},false,401),{restored:session});await x.api.ready;await assert.rejects(x.api.request('/auth/me'),/Session expirée/);assert.equal(x.api.isAuthenticated(),false);
});
test('Une erreur de login ne déconnecte pas une session déjà valide',async()=>{
 const x=client(async()=>response({message:'Connexion refusée'},false,401),{restored:session});await x.api.ready;await assert.rejects(x.api.request('/auth/web/login',{method:'POST',body:{}}),/Connexion refusée/);assert.equal(x.api.isAuthenticated(),true);
});
test('Configuration externe refusée : aucun cookie, CSRF ou identifiant transmis',async()=>{
 const x=client(async()=>response({}),{config:{apiBase:'https://attacker.test/api'}});await x.api.ready;await assert.rejects(x.api.request('/auth/me'),/espace client est momentanément indisponible/);assert.equal(x.calls.length,0);
});
test('Chemins API externes, traversées, fragments et séparateurs encodés refusés',async()=>{
 const x=client(async()=>response({}));await x.api.ready;const before=x.calls.length;
 for(const p of ['//attacker.test/','/../auth/me','/%2e%2e/auth/me','/orders/a%2fb','/orders/a\\b','/orders/id#fragment','/orders/%ZZ'])await assert.rejects(x.api.request(p),/invalide/);
 assert.equal(x.calls.length,before);
});
test('URLs images et paiement : origine, protocole, hôte et identifiants vérifiés',async()=>{
 const {api}=client(async()=>response({}));await api.ready;
 for(const value of [null,'','javascript:alert(1)','data:text/html,test','file:///test','https://attacker.test/img.jpg','http://name:password@localhost:3000/img.jpg'])assert.equal(api.safeURL(value),null);
 assert.equal(api.safeURL('/assets/img/hero.jpg'),'http://localhost:3000/assets/img/hero.jpg');
 for(const value of [null,'','http://checkout.stripe.com/x','https://checkout.stripe.com.attacker.test/x','https://attacker.test/x','https://name:password@checkout.stripe.com/x','https://checkout.stripe.com:444/x'])assert.equal(api.validCheckoutURL(value),null);
 assert.equal(api.validCheckoutURL('https://checkout.stripe.com/c/pay/test'),'https://checkout.stripe.com/c/pay/test');
});
test('Erreur réseau mutation : résultat incertain explicite sans faux succès',async()=>{
 const {api}=client(async()=>{throw new TypeError('network');});await api.ready;await assert.rejects(api.request('/orders',{method:'POST',body:{}}),e=>e.uncertain===true&&/momentanément indisponible/.test(e.message));
});
test('Une réponse401 périmée ne détruit pas une nouvelle connexion',async()=>{
 let finish;const x=client(()=>new Promise(r=>{finish=r;}),{restored:session});await x.api.ready;
 const old=x.api.request('/orders');await Promise.resolve();x.api.login({user:{id:'next-user'},csrfToken:'next-csrf-token-32-characters-long'});finish(response({message:'Ancienne session'},false,401));await assert.rejects(old,/Ancienne session/);assert.equal(x.api.getSession().user.id,'next-user');
});
test('L’ouverture directe du fichier ne lance aucun appel API',async()=>{
 const x=client(async()=>response({}),{protocol:'file:'});await x.api.ready;await assert.rejects(x.api.request('/auth/me'),/espace client est momentanément indisponible/);assert.equal(x.calls.length,0);
});
