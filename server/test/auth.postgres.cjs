/* Real HTTP + PostgreSQL tests, restricted to a dedicated local audit database. */
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
require('ts-node/register');
const db=new URL(process.env.DATABASE_URL||'postgresql://invalid/');
if(process.env.NODE_ENV!=='test'||!['localhost','127.0.0.1'].includes(db.hostname)||db.pathname!=='/ocadre_audit')throw new Error('Tests réservés à la base locale isolée ocadre_audit avec NODE_ENV=test.');
const suffix=randomUUID(),email=`http-${suffix}@example.test`,otherEmail=`http-other-${suffix}@example.test`;
process.env.ADMIN_EMAILS=email;
const {NestFactory}=require('@nestjs/core');
const {JwtService}=require('@nestjs/jwt');
const {AppModule}=require('../src/app.module.ts');
const {configureHttpApp}=require('../src/main.ts');
const {PrismaService}=require('../src/prisma/prisma.service.ts');
let app,prisma,base,cookieA,cookieB,csrfA,csrfB,userA,address;
const password='Fixture-Only-Password-123';
async function request(route,{cookie,csrf,origin,method='GET',body,bearer,headers={}}={}){
 const h={'X-Ocadre-Web':'1',Origin:origin||base,...headers};
 if(cookie)h.Cookie=cookie;if(csrf)h['X-CSRF-Token']=csrf;if(bearer)h.Authorization='Bearer '+bearer;
 if(body!==undefined)h['Content-Type']='application/json';
 return fetch(base+'/api'+route,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),redirect:'manual'});
}
before(async()=>{
 app=await NestFactory.create(AppModule,{logger:['error'],abortOnError:false,bodyParser:false,rawBody:true});configureHttpApp(app);await app.listen(0,'127.0.0.1');base=await app.getUrl();process.env.APP_ORIGIN=base;prisma=app.get(PrismaService);
});
after(async()=>{
 if(prisma)await prisma.user.deleteMany({where:{email:{in:[email,otherEmail]}}});
 if(app)await app.close();
});
test('HTTP réel : origine, champs interdits et sessions cookies sans JWT exposé',async()=>{
 let r=await request('/auth/web/signup',{method:'POST',origin:'https://attacker.example',body:{email,password,name:'Fixture'}});assert.equal(r.status,403);
 r=await request('/auth/web/signup',{method:'POST',body:{email,password,name:'Fixture',isAdmin:true}});assert.equal(r.status,400);
 r=await request('/auth/web/signup',{method:'POST',body:{email,password,name:'Audit HTTP'}});assert.equal(r.status,201);
 const auth=await r.json();assert.equal(auth.token,undefined);assert.equal(auth.csrfToken.length,43);userA=auth.user;csrfA=auth.csrfToken;
 const header=r.headers.getSetCookie().find(s=>s.startsWith('ocadre_session='));assert.match(header,/HttpOnly/i);assert.match(header,/SameSite=Strict/i);assert.match(header,/Path=\/api/i);cookieA=header.split(';')[0];
 const sessions=await prisma.webSession.findMany({where:{userId:userA.id}});assert.equal(sessions.length,1);assert.notEqual(sessions[0].id,cookieA.split('=')[1]);assert.equal(sessions[0].id.length,64);
});
test('HTTP réel : CSRF obligatoire, droits admin non attribués par adresse e-mail',async()=>{
 let r=await request('/auth/web/session',{cookie:cookieA});assert.equal(r.status,200);assert.equal((await r.json()).user.isAdmin,false);
 r=await request('/profile',{cookie:cookieA,method:'PATCH',body:{name:'Forbidden'}});assert.equal(r.status,403);
 r=await request('/profile',{cookie:cookieA,csrf:'z'.repeat(43),method:'PATCH',body:{name:'Forbidden'}});assert.equal(r.status,403);
 r=await request('/profile',{cookie:cookieA,csrf:csrfA,origin:'https://attacker.example',method:'PATCH',body:{name:'Forbidden'}});assert.equal(r.status,403);
 r=await request('/profile',{cookie:cookieA,csrf:csrfA,method:'PATCH',body:{name:'Audit Updated'}});assert.equal(r.status,200);assert.equal((await r.json()).user.name,'Audit Updated');
 r=await request('/admin/orders?restaurantId=forbach',{cookie:cookieA});assert.equal(r.status,403);
});
test('HTTP réel : les adresses restent isolées entre utilisateurs',async()=>{
 let r=await request('/addresses',{cookie:cookieA,csrf:csrfA,method:'POST',body:{label:'Fixture',street:'1 rue du Test',postalCode:'57600',city:'Forbach'}});assert.equal(r.status,201);address=await r.json();
 r=await request('/auth/web/signup',{method:'POST',body:{email:otherEmail,password,name:'Other Fixture'}});assert.equal(r.status,201);let result=await r.json();csrfB=result.csrfToken;cookieB=r.headers.getSetCookie().find(s=>s.startsWith('ocadre_session=')).split(';')[0];
 r=await request('/addresses/'+address.id,{cookie:cookieB,csrf:csrfB,method:'PATCH',body:{street:'Forbidden'}});assert.equal(r.status,404);
 r=await request('/addresses/'+address.id,{cookie:cookieB,csrf:csrfB,method:'DELETE'});assert.equal(r.status,404);
 assert.equal((await prisma.address.findUnique({where:{id:address.id}})).street,'1 rue du Test');
});
test('HTTP réel : JWT mobile vérifié, cookies révoqués après déconnexion',async()=>{
 let r=await request('/auth/login',{method:'POST',body:{email,password}});assert.equal(r.status,201);const native=await r.json();assert.ok(native.token);
 r=await request('/auth/me',{bearer:native.token});assert.equal(r.status,200);
 const jwt=new JwtService({secret:process.env.JWT_SECRET});
 const forged=jwt.sign({sub:userA.id},{algorithm:'HS384',issuer:'ocadre-api',audience:'ocadre-mobile',expiresIn:'5m'});
 r=await request('/auth/me',{bearer:forged});assert.equal(r.status,401);
 const wrongAudience=jwt.sign({sub:userA.id},{algorithm:'HS256',issuer:'ocadre-api',audience:'attacker',expiresIn:'5m'});
 r=await request('/auth/me',{bearer:wrongAudience});assert.equal(r.status,401);
 r=await request('/auth/web/logout',{cookie:cookieA,csrf:csrfA,method:'POST'});assert.equal(r.status,201);
 r=await request('/auth/web/session',{cookie:cookieA});assert.equal(r.status,401);assert.equal(await prisma.webSession.count({where:{userId:userA.id}}),0);
});
test('HTTP réel : en-têtes CSP, limite corps et limitation des connexions',async()=>{
 let r=await request('/settings');assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 r=await request('/auth/web/login',{method:'POST',body:{email,password:'x'.repeat(70000)}});assert.equal(r.status,413);assert.doesNotMatch(await r.text(),/stack|node_modules|prisma|password.*xxxx/i);
 let throttled=false;
 for(let i=0;i<12;i++){r=await request('/auth/web/login',{method:'POST',body:{email:'missing@example.test',password:'Wrong-Password'}});if(r.status===429){throttled=true;assert.ok(Number(r.headers.get('retry-after'))>0);break;}assert.equal(r.status,401);}
 assert.equal(throttled,true);
});
