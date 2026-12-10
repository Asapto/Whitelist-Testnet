const {JSDOM}=require('jsdom');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../../web');
const original=JSON.parse(fs.readFileSync(path.join(root,'assets/data/menu.json'),'utf8'));
const otherMenu=JSON.parse(fs.readFileSync(path.join(root,'assets/data/menu-autres.json'),'utf8'));
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();
const toApi=source=>({categories:source.categories.map(c=>({id:c.id,slug:c.id,name:c.nom,description:c.sous_titre,products:c.items.map(p=>({id:p.id,name:p.nom,description:p.desc,basePriceCents:Math.round(p.prix*100),isFeatured:!!p.populaire,isAvailable:true,allergens:[],optionGroups:(p.options||c.options||[]).map(k=>{const group=source.options[k];const defaults=Array.isArray(group.defaut)?group.defaut:[group.defaut];return {id:p.id+'--'+k,name:group.label,kind:group.kind,isRequired:group.isRequired,minChoices:group.minChoices,maxChoices:group.maxChoices,choices:group.choix.map((choice,i)=>({...choice,id:p.id+'--'+k+'--'+choice.id,name:choice.nom,isDefault:choice.isDefault||defaults.includes(choice.id),sortOrder:i}))};})}))}))});
const catalogue=toApi(original),otherCatalogue=toApi(otherMenu);
const restaurants={items:original.secteurs.map(s=>({id:s.id,slug:s.id,name:s.restaurant,city:s.nom,street:s.adresse,postalCode:s.codes_postaux[0],phone:s.telephone,isOpenNow:true,isOpenForOrders:true,deliveryEnabled:true,deliveryPostalCodes:s.codes_postaux,deliveryFeeTiers:s.livraison.paliers.map(t=>({fromCents:Math.round(t.des*100),feeCents:Math.round(t.frais*100)})),minimumDeliveryCents:Math.round(s.livraison.minimum*100)}))};
const user={id:'fixture-user',name:'Camille Test',email:'fixture@example.test',phone:'0612345678'};
const tick=()=>new Promise(r=>setImmediate(r));
async function settle(){for(let i=0;i<8;i++)await tick();}
async function until(fn){for(let i=0;i<250;i++){if(fn())return;await new Promise(r=>setTimeout(r,2));}throw new Error('Résultat attendu non observé');}
async function boot({online=true,auth=true,enabled=true,failOrder=false,deferredOrder=false,cat=catalogue,menu=original,saved=null,page='commander.html',query=''}={}){
 const dom=new JSDOM(fs.readFileSync(path.join(root,page),'utf8'),{url:'http://localhost:3000/'+page+query,runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,calls=[];let attempts=0,releaseOrder;
 Object.defineProperty(w,'crypto',{value:require('node:crypto').webcrypto});w.TextEncoder=TextEncoder;
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 if(saved)w.localStorage.setItem('ocadre-order',JSON.stringify(saved));
 const response=(data,ok=true,status=200)=>({ok,status,json:async()=>structuredClone(data)});
 w.fetch=async (url,options={})=>{
   calls.push({url,options});
   if(url==='assets/data/menu.json')return response(menu);
   if(url==='assets/data/menu-autres.json')return response(otherMenu);
   if(!online)throw new w.TypeError('offline');
   if(url==='/api/auth/web/session')return auth?response({user,csrfToken:'fixture-csrf-token-32-characters-long'}):response({message:'Session absente'},false,401);
   if(url==='/api/menu?restaurantId=forbach')return response(cat);
   if(url.startsWith('/api/menu?restaurantId='))return response(otherCatalogue);
   if(url==='/api/restaurants')return response(restaurants);
   if(url==='/api/settings')return response({tarifsValides:true,ordersEnabled:enabled,paymentsEnabled:false});
   if(url==='/api/favorites')return response({productIds:['forbach--reine']});
   if(url==='/api/auth/me')return response({user});
   if(url==='/api/addresses'&&options.method==='POST')return response({id:'new-address',...JSON.parse(options.body)});
   if(url==='/api/addresses')return response({items:[]});
   if(url.includes('/slots?'))return response({date:'2026-12-09',slots:[{start:'2026-12-09T18:00:00.000Z',end:'2026-12-09T18:15:00.000Z',label:'19h00',available:true}]});
   if(url==='/api/orders'&&options.method==='POST') {
      attempts++;
      if(failOrder==='networkOnce'&&attempts===1)throw new w.TypeError('network after commit');
      if(failOrder===true)return response({message:'Ce créneau est complet.'},false,409);
      if(deferredOrder)await new Promise(resolve=>{releaseOrder=resolve;});
      return response({id:'fixture-order',orderNumber:42,slotStart:'2026-12-09T18:00:00.000Z',totalCents:2150,paymentStatus:'pending',status:'PENDING'});
   }
   if(url.startsWith('/api/favorites/'))return response({productId:url.split('/').pop(),isFavorite:true});
   throw new Error('Unmocked '+url);
 };
 for(const name of ['config.js','api.js'])w.eval(fs.readFileSync(path.join(root,'assets/js',name),'utf8'));
 if(auth)w.OcadreAPI.login({csrfToken:'fixture-csrf-token-32-characters-long',user});
 w.eval(fs.readFileSync(path.join(root,'assets/js/order.js'),'utf8'));
 await settle();
 return {w,dom,calls,releaseOrder:()=>releaseOrder(),$:s=>w.document.querySelector(s)};
}
async function add(x,qty=2){x.$('[data-secteur="forbach"]').click();x.$('.item__add[data-id="forbach--napolitaine"]').click(); const thick=x.$('#choice-forbach--napolitaine--double-pate--double'); if(thick){thick.checked=true;thick.dispatchEvent(new x.w.Event('change',{bubbles:true}));}x.$('#modal-qty').value=qty;x.$('#modal-ok').click();await settle();}
async function checkout(x){x.$('#panier-commander').click();await settle();x.$('#heure').value='2026-12-09T18:00:00.000Z';x.$('#telephone').value='0612345678';x.$('#adresse').value='40 rue Test';x.$('#cp2').value='57600';x.$('#ville').value='Forbach';}
function submit(x){x.$('#form-commande').dispatchEvent(new x.w.Event('submit',{bubbles:true,cancelable:true}));}
test('Catalogue API, options et suppléments dans le panier Whitelist',async()=>{const x=await boot();try{assert.equal(x.w.document.querySelectorAll('.item').length,76);assert.equal(x.$('[data-favorite="forbach--reine"]').getAttribute('aria-pressed'),'true');await add(x);assert.match(x.$('#panier-total').textContent,/25,00/);assert.match(x.$('#panier-lignes').textContent,/Double pâte fromage/);assert.equal(x.$('#panier-commander').disabled,false);}finally{x.dom.window.close();}});
test('Livraison gratuite et quantité limitée à 20',async()=>{const x=await boot();try{await add(x,4);assert.match(x.$('#panier-total').textContent,/40,00/);assert.equal(x.$('#panier-livraison').textContent,'Offerte');for(let i=0;i<30;i++)x.$('.ligne__qty button[data-d="1"]').click();assert.match(x.$('.ligne__qty').textContent,/20/);}finally{x.dom.window.close();}});
test('Connexion requise, panier conservé',async()=>{const x=await boot({auth:false});try{await add(x);assert.equal(x.$('#panier-retraits').hidden,true);await checkout(x);assert.ok(x.$('#checkout-account a[href="compte.html?retour=commande"]'));submit(x);await settle();assert.match(x.$('#checkout-message').textContent,/Connectez-vous/);assert.equal(x.calls.filter(c=>c.url==='/api/orders').length,0);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart.length,1);}finally{x.dom.window.close();}});
test('Création de commande : IDs options envoyés, total serveur, état paiement en attente',async()=>{const x=await boot();try{await add(x);await checkout(x);submit(x);await until(()=>!x.$('#confirmation').hidden);const call=x.calls.find(c=>c.url==='/api/orders');assert.ok(call);const dto=JSON.parse(call.options.body);assert.deepEqual(dto.items,[{productId:'forbach--napolitaine',quantity:2,choiceIds:['forbach--napolitaine--fmt-800-1600-2300--29','forbach--napolitaine--double-pate--double']}]);assert.equal(dto.addressId,'new-address');assert.equal(dto.restaurantId,'forbach');assert.equal(dto.slotStart,'2026-12-09T18:00:00.000Z');assert.match(x.$('#confirmation').textContent,/Paiement en attente/);assert.match(x.$('#confirmation').textContent,/21,50/);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart.length,0);}finally{x.dom.window.close();}});
test('Créneau refusé : erreur visible, panier conservé',async()=>{const x=await boot({failOrder:true});try{await add(x);await checkout(x);submit(x);await until(()=>x.$('#checkout-message').textContent.includes('Ce créneau est complet'));assert.match(x.$('#checkout-message').textContent,/Ce créneau est complet/);assert.equal(x.$('#confirmation').hidden,true);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart.length,1);assert.equal(x.$('#form-commande button[type=submit]').disabled,false);}finally{x.dom.window.close();}});
test('Commandes fermées : aucune commande envoyée',async()=>{const x=await boot({enabled:false});try{await add(x);assert.match(x.$('#secteur-info').textContent,/commande en ligne est fermée/);assert.doesNotMatch(x.$('#secteur-info').textContent,/commander dès maintenant/);assert.match(x.$('.panier__fine').textContent,/fermée/);await checkout(x);submit(x);await settle();assert.match(x.$('#checkout-message').textContent,/fermée/);assert.equal(x.calls.filter(c=>c.url==='/api/orders').length,0);}finally{x.dom.window.close();}});
test('Mode hors ligne : brouillon explicite et panier conservé',async()=>{const x=await boot({online:false,auth:false});try{await add(x);x.$('#panier-commander').click();await settle();x.$('#heure').selectedIndex=1;x.$('#prenom').value='Camille';x.$('#nom').value='Test';x.$('#telephone').value='0612345678';x.$('#adresse').value='40 rue Test';x.$('#cp2').value='57600';x.$('#ville').value='Forbach';submit(x);await settle();assert.match(x.$('#confirmation').textContent,/n’a pas été envoyée/);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart.length,1);assert.ok(x.$('#confirmation a[href^="tel:"]'));}finally{x.dom.window.close();}});
test('Ancien panier : prix périmé corrigé et produit inconnu retiré',async()=>{const saved={secteur:'forbach',mode:'emporter',cart:[{id:'forbach--napolitaine',key:'test',qty:1,prix:0.01,options:{Format:'29 cm'},choiceIds:['forbach--napolitaine--fmt-800-1600-2300--29']},{id:'missing',key:'bad',qty:1,prix:1}]};const x=await boot({saved});try{assert.match(x.$('#panier-total').textContent,/8,00/);assert.equal(x.w.document.querySelectorAll('.ligne').length,1);}finally{x.dom.window.close();}});

test('Touches de créneaux : jour API et heure ISO sélectionnés dans le formulaire',async()=>{const x=await boot();try{await add(x);x.$('#panier-commander').click();await settle();assert.equal(x.w.document.querySelectorAll('#slots [data-day]').length,2);const tomorrow=x.w.document.querySelectorAll('#slots [data-day]')[1];tomorrow.click();await settle();const request=x.calls.filter(c=>c.url.includes('/slots?')).at(-1);assert.ok(request.url.endsWith('&date='+x.$('#jour').value));x.$('#slots [data-time]').click();assert.equal(x.$('#heure').value,'2026-12-09T18:00:00.000Z');assert.equal(x.$('#slots [data-time]').getAttribute('aria-pressed'),'true');}finally{x.dom.window.close();}});

test('Options multiples : minimum et maximum réels bloquent un choix incomplet',async()=>{const cat=structuredClone(catalogue);cat.categories[0].products[0].optionGroups=[{id:'forbach--napolitaine--extras',name:'Extras',isRequired:true,minChoices:2,maxChoices:2,choices:[{id:'extra-a',name:'A',priceDeltaCents:100,isDefault:false},{id:'extra-b',name:'B',priceDeltaCents:100,isDefault:false},{id:'extra-c',name:'C',priceDeltaCents:100,isDefault:false}]}];const x=await boot({cat});try{x.$('[data-secteur="forbach"]').click();x.$('.item__add[data-id="forbach--napolitaine"]').click();x.$('#choice-extra-a').checked=true;x.$('#modal-ok').click();assert.match(x.$('#modal-error').textContent,/Vérifiez votre choix/);assert.equal(x.w.document.querySelectorAll('.ligne').length,0);x.$('#choice-extra-b').checked=true;x.$('#choice-extra-c').checked=true;x.$('#modal-ok').click();assert.equal(x.w.document.querySelectorAll('.ligne').length,0);x.$('#choice-extra-c').checked=false;x.$('#modal-ok').click();assert.equal(x.w.document.querySelectorAll('.ligne').length,1);const saved=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0];assert.deepEqual(saved.choiceIds,['extra-a','extra-b']);assert.equal(saved.prix,10);}finally{x.dom.window.close();}});

test('La carte en lecture seule utilise le même catalogue API sans panier ni erreur',async()=>{const x=await boot({page:'carte.html'});try{assert.equal(x.w.document.querySelectorAll('.item--lecture').length,76);assert.equal(x.w.document.querySelectorAll('.item__add').length,0);assert.equal(x.w.document.querySelectorAll('[data-favorite]').length,0);assert.ok(x.calls.some(c=>c.url==='/api/menu?restaurantId=forbach'));assert.match(x.$('.item--lecture').textContent,/Napolitaine/);}finally{x.dom.window.close();}});

test('Un favori ouvre la recherche du produit sans ajout automatique',async()=>{const x=await boot({query:'?produit=forbach--reine'});try{assert.equal(x.$('#recherche').value,'Reine');const visible=[...x.w.document.querySelectorAll('.item')].filter(el=>!el.hidden);assert.ok(visible.length);assert.ok(visible.some(el=>el.dataset.id==='forbach--reine'));assert.equal(x.w.document.querySelectorAll('.ligne').length,0);}finally{x.dom.window.close();}});

test('Retry après réponse perdue : même identifiant de commande, aucune PII dans la clé persistée',async()=>{const x=await boot({failOrder:'networkOnce'});try{await add(x);await checkout(x);submit(x);await until(()=>x.$('#checkout-message').textContent.includes('conservé'));const first=x.calls.find(c=>c.url==='/api/orders');assert.ok(first);const stored=x.w.sessionStorage.getItem('ocadre-order-request');assert.ok(stored);assert.equal(stored.includes('rue Test'),false);assert.equal(stored.includes('0612345678'),false);assert.match(x.$('#checkout-message').textContent,/conservé/);submit(x);await until(()=>!x.$('#confirmation').hidden);const posts=x.calls.filter(c=>c.url==='/api/orders');assert.equal(posts.length,2);const a=JSON.parse(posts[0].options.body),b=JSON.parse(posts[1].options.body);assert.match(a.clientRequestId,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);assert.equal(a.clientRequestId,b.clientRequestId);assert.equal(x.w.sessionStorage.getItem('ocadre-order-request'),null);}finally{x.dom.window.close();}});

test('Double soumission pendant une requête : un seul POST orders',async()=>{const x=await boot({deferredOrder:true});try{await add(x);await checkout(x);submit(x);submit(x);await until(()=>x.calls.some(c=>c.url==='/api/orders'));assert.equal(x.calls.filter(c=>c.url==='/api/orders').length,1);x.releaseOrder();await until(()=>!x.$('#confirmation').hidden);assert.match(x.$('#confirmation').textContent,/enregistrée/);}finally{x.dom.window.close();}});

test('URL avec encodage invalide : carte utilisable, aucun plantage du moteur',async()=>{const x=await boot({query:'?produit=%ZZ#cat-%ZZ'});try{assert.equal(x.w.document.querySelectorAll('.item').length,76);assert.equal(x.w.document.body.classList.contains('order-ready'),true);}finally{x.dom.window.close();}});

test('Panier persistant corrompu : choix invalides rejetés et prix locaux jamais réutilisés',async()=>{const saved={secteur:'forbach',mode:'emporter',cart:[{id:'forbach--napolitaine',key:'invalid',qty:1,prix:0.01,options:{},choiceIds:{bad:true}},{id:'forbach--arancina-viande',key:'valid',qty:1,prix:0.01,options:{unexpected:'<script>bad()</script>'}}]};const x=await boot({saved});try{assert.equal(x.w.document.querySelectorAll('.ligne').length,1);assert.match(x.$('#panier-total').textContent,/13,80/);assert.equal(x.$('#panier-lignes').textContent.includes('<script>'),false);assert.equal(x.w.document.body.classList.contains('order-ready'),true);}finally{x.dom.window.close();}});

const BETTING=otherMenu.categories.reduce((n,c)=>n+c.items.length,0);
async function openFreyming(x,id){if(x.$('[data-secteur="merlebach"]').getAttribute('aria-pressed')!=='true'){x.$('[data-secteur="merlebach"]').click();await settle();}x.$('.item__add[data-id="'+id+'"]').click();}
function choose(x,id,checked=true){const el=x.$('#choice-'+id);assert.ok(el,id);el.checked=checked;el.dispatchEvent(new x.w.Event('change',{bubbles:true}));}
/* n° 29 Spéciale (réponse du propriétaire du 10 décembre 2026) : base tomate ou crème sans supplément, jusqu'à 3 ingrédients
   inclus, le 4e grisé ; au-delà, suppléments payants. prices = prix imprimés 29 / 40 / 40x60 cm du restaurant, en euros. */
function speciale(x,id,fmtKey,prices){
 const p=id+'--',inc=p+'speciale-inclus--',fmt=p+fmtKey+'--',price=()=>x.$('#modal-price').textContent,euro=v=>new RegExp(v.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.?'));
 assert.match(x.$('#modal-desc').textContent,/Base sauce tomate ou crème, fromage\. Jusqu’à 3 ingrédients au choix inclus/);assert.doesNotMatch(x.$('#modal').textContent,/4 ingrédients/);
 assert.equal(x.w.document.querySelectorAll('input[name^="'+p+'speciale-quatre"]').length,0);
 assert.equal(x.w.document.querySelectorAll('input[name="'+p+'speciale-base"]').length,2);assert.ok(x.$('#choice-'+p+'speciale-base--sauce-tomate').checked);
 assert.equal(x.w.document.querySelectorAll('input[name="'+inc.slice(0,-2)+'"]').length,38);assert.equal(x.w.document.querySelectorAll('input[name="'+inc.slice(0,-2)+'"]:checked').length,0);
 assert.match(x.$('input[name="'+inc.slice(0,-2)+'"]').closest('fieldset').querySelector('legend').textContent,/Jusqu’à 3 ingrédients inclus \(facultatif\) · 0 à 3 choix/);
 assert.equal(x.$('#choice-'+p+'preparation-epaisse--calzone'),null);assert.ok(x.$('#choice-'+p+'preparation-epaisse--epaisse'));assert.ok(x.$('#choice-'+p+'double-pate--double'));
 const formats=['29','40','40x60'];
 /* base seule, tomate puis crème : prix imprimé de chaque format */
 formats.forEach((f,i)=>{choose(x,fmt+f);choose(x,p+'speciale-base--sauce-tomate');assert.match(price(),euro(prices[i]));choose(x,p+'speciale-base--creme');assert.match(price(),euro(prices[i]));});
 /* trois ingrédients inclus (dont le saumon) : toujours le prix imprimé ; le quatrième ne peut pas être coché */
 for(const name of ['jambon','champignons-frais','saumon'])choose(x,inc+name);
 formats.forEach((f,i)=>{choose(x,fmt+f);assert.match(price(),euro(prices[i]));});
 const fourth=x.$('#choice-'+inc+'olives');assert.equal(fourth.disabled,true);assert.equal(x.$('#choice-'+inc+'jambon').disabled,false);
 assert.equal([...x.w.document.querySelectorAll('input[name="'+inc.slice(0,-2)+'"]')].filter(el=>!el.disabled).length,3);
 /* forcé malgré tout (case réactivée à la main) : refusé à la validation */
 fourth.disabled=false;fourth.checked=true;fourth.dispatchEvent(new x.w.Event('change',{bubbles:true}));x.$('#modal-ok').click();assert.match(x.$('#modal-error').textContent,/Jusqu’à 3 ingrédients inclus/);assert.equal(x.$('#modal').hidden,false);
 choose(x,inc+'olives',false);choose(x,inc+'saumon',false);assert.equal(fourth.disabled,false);choose(x,inc+'olives');assert.equal(x.$('#choice-'+inc+'saumon').disabled,true);
 /* au-delà : un supplément payant de chaque tarif, 1+2+3 / 2+4+6 / 3+6+9 € selon le format */
 choose(x,p+'extra-legume-fromage--poivrons');choose(x,p+'extra-viande--merguez');choose(x,p+'extra-saumon-saint-jacques-escargots--saumon');
 formats.forEach((f,i)=>{choose(x,fmt+f);assert.match(price(),euro(prices[i]+[6,12,18][i]));});
 choose(x,p+'extra-viande--merguez',false);choose(x,p+'extra-saumon-saint-jacques-escargots--saumon',false);assert.match(price(),euro(prices[2]+3));
 choose(x,fmt+'29');x.$('#modal-ok').click();assert.equal(x.$('#modal').hidden,true);
 const line=x.$('#panier-lignes').textContent;for(const word of ['Crème','Jambon','Champignons frais','Olives','Poivrons'])assert.match(line,new RegExp(word));assert.match(line,euro(prices[0]+1));
}
function open(x,id){x.$('[data-secteur="forbach"]').click();x.$('.item__add[data-id="'+id+'"]').click();}
for(const online of [false,true]){
 test((online?'API':'Statique')+' : ancien restaurant fermé supprimé des liens et paniers restaurés',async()=>{
  const saved={secteur:'saint-avold',mode:'emporter',cartRestaurantId:'saint-avold',cart:[{id:'margherita',qty:1,prix:8.5,options:{}}],carts:{'saint-avold':[{id:'margherita',qty:1,prix:8.5,options:{}}]}};
  const x=await boot({online,saved,query:'?secteur=saint-avold'});try{
   assert.equal(x.$('[data-secteur="saint-avold"]'),null);assert.equal(x.w.document.querySelectorAll('.sector-pick').length,2);
   assert.match(x.$('#order-service').textContent,/n’est plus disponible.*Forbach ou Freyming/);assert.equal(x.w.document.querySelectorAll('.ligne').length,0);
   const restored=JSON.parse(x.w.localStorage.getItem('ocadre-order'));assert.equal(restored.secteur,null);assert.equal(restored.carts['saint-avold'],undefined);
   assert.ok(!x.w.location.search.includes('saint-avold'));assert.ok(!x.calls.some(c=>String(c.url).includes('restaurantId=saint-avold')));assert.ok(!x.calls.some(c=>c.url==='/api/orders'));
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : format et trois familles de suppléments recalculés sans double base',async()=>{
  const x=await boot({online});try{open(x,'forbach--napolitaine');choose(x,'forbach--napolitaine--extra-viande--jambon');choose(x,'forbach--napolitaine--extra-saumon-saint-jacques-escargots--saumon');choose(x,'forbach--napolitaine--extra-legume-fromage--olives');assert.match(x.$('#modal-price').textContent,/14,00/);
   choose(x,'forbach--napolitaine--fmt-800-1600-2300--40');assert.match(x.$('#modal-price').textContent,/28,00/);assert.match(x.$('[data-choice-price="forbach--napolitaine--extra-saumon-saint-jacques-escargots--saumon"]').textContent,/6,00/);
   choose(x,'forbach--napolitaine--fmt-800-1600-2300--40x60');assert.match(x.$('#modal-price').textContent,/41,00/);choose(x,'forbach--napolitaine--fmt-800-1600-2300--29');assert.match(x.$('#modal-price').textContent,/14,00/);x.$('#modal-ok').click();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,14);
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : sauce obligatoire, un fromage inclus puis deuxième à 0,50 €',async()=>{
  const x=await boot({online});try{assert.match(x.$('.item[data-id="forbach--pates-composer"] .item__price').textContent,/dès 10,80/);open(x,'forbach--pates-composer');assert.match(x.$('#modal-price').textContent,/10,80/);assert.match(x.$('#modal-base-price').textContent,/9,80/);
   choose(x,'forbach--pates-composer--deuxieme-fromage--mozzarella');assert.match(x.$('#modal-price').textContent,/11,30/);choose(x,'forbach--pates-composer--sauce-pates--tomates-basilic',false);x.$('#modal-ok').click();assert.match(x.$('#modal-error').textContent,/Sauce maison/);assert.equal(x.w.document.querySelectorAll('.ligne').length,0);
   choose(x,'forbach--pates-composer--sauce-pates--scampi');assert.match(x.$('#modal-price').textContent,/15,30/);x.$('#modal-ok').click();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,15.3);
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : pâtes des deux restaurants, « Penne Rigate », sauce « Poulet mariné crème champignons », Rustico commune, 9,80 € + la sauce (réponses b22 à b26)',async()=>{
  const x=await boot({online});try{
   const text=s=>s.replace(/[  ]/g,' ');
   for(const [prefix,shape,opener] of [['forbach','penne',async id=>open(x,id)],['freyming','penne-rigate',id=>openFreyming(x,id)]]){
    const id=prefix+'--pates-composer',label=choice=>text(x.$('label[for="choice-'+id+'--'+choice+'"]').textContent);
    await opener(id);const options=text(x.$('#modal-options').textContent);
    assert.match(text(x.$('.item[data-id="'+id+'"] .item__example').textContent),/^Exemple : penne rigate, sauce tomates-basilic et mozzarella\.$/);
    assert.ok(x.$('#choice-'+id+'--forme-pates--'+shape).checked);assert.match(label('forme-pates--'+shape),/Penne Rigate/);
    assert.match(label('sauce-pates--creme-champignons-poulet-marine'),/Poulet mariné crème champignons/);assert.match(label('sauce-pates--creme-champignons-poulet-marine'),/Viande halal/);
    assert.match(label('sauce-pates--rustico'),/Pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pin/);
    assert.doesNotMatch(options,/pignons de pain|Crème champignons - poulet mariné|Penne(?! Rigate)/);
    assert.match(text(x.$('#modal-base-price').textContent),/9,80/);
    for(const [sauce,total] of [['tomates-basilic',/10,80/],['creme-champignons-poulet-marine',/13,80/],['rustico',/14,80/]]){choose(x,id+'--sauce-pates--'+sauce);assert.match(text(x.$('#modal-price').textContent),total,sauce);}
    choose(x,id+'--sauce-pates--creme-champignons-poulet-marine');x.$('#modal-ok').click();
    const cart=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart;assert.equal(cart.length,1);assert.equal(cart[0].prix,13.8);
    assert.equal(cart[0].label,'Penne Rigate · Poulet mariné crème champignons · Mozzarella');
    assert.match(text(x.$('#panier-lignes').textContent),/Penne Rigate · Poulet mariné crème champignons · Mozzarella/);
    assert.deepEqual(cart[0].choiceIds,[id+'--forme-pates--'+shape,id+'--sauce-pates--creme-champignons-poulet-marine',id+'--fromage-inclus--mozzarella']);
    x.$('#panier-lignes .ligne__qty button[data-d="-1"]').click();await settle();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart.length,0);
   }
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : Pizza Nutella de Forbach en trois tailles (11, 20 et 30 €, réponse b20), un à trois fruits inclus',async()=>{
  const id='forbach--pizza-nutella',fmt=id+'--fmt-parts-1100-2000-3000--',fruit=id+'--fruits-nutella--',cart=()=>JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart;
  const x=await boot({online});try{
   // Les trois tailles et leurs prix viennent de la carte de Freyming : même groupe « Format » dans les deux cartes.
   assert.deepEqual(original.options['fmt-parts-1100-2000-3000'],otherMenu.options['fmt-parts-1100-2000-3000']);assert.equal(original.options['fmt-1100-2000'],undefined);
   open(x,id);assert.match(x.$('#modal-price').textContent,/11,00/);assert.deepEqual([...x.w.document.querySelectorAll('#modal-options input[id^="choice-'+fmt+'"]')].map(el=>el.id.slice(('choice-'+fmt).length)),['2-4-personnes','4-8-personnes','8-12-personnes']);
   assert.doesNotMatch(x.$('#modal-options').textContent,/Normale|Maxi/);for(const label of ['2-4 personnes','4-8 personnes','8-12 personnes'])assert.match(x.$('#modal-options').textContent,new RegExp(label));
   // Aucun fruit : refusé. Un fruit puis trois fruits : même prix, les fruits sont inclus.
   choose(x,fmt+'4-8-personnes');for(const name of ['banane','poire','ananas'])choose(x,fruit+name,false);x.$('#modal-ok').click();assert.match(x.$('#modal-error').textContent,/Fruits inclus/);assert.equal(cart().length,0);x.$('#modal-close').click();
   let total=0,lines=0;
   for(const [size,price] of [['2-4-personnes',11],['4-8-personnes',20],['8-12-personnes',30]])for(const fruits of [['ananas'],['banane','poire','ananas']]){
    open(x,id);choose(x,fmt+size);for(const name of ['banane','poire','ananas'])choose(x,fruit+name,fruits.includes(name));
    assert.match(x.$('#modal-price').textContent,new RegExp(price+',00'),size);x.$('#modal-ok').click();total+=price;lines++;
    const saved=cart();assert.equal(saved.length,lines,size+' '+fruits.length);const line=saved.at(-1);assert.equal(line.prix,price);assert.equal(line.qty,1);
    assert.deepEqual(line.choiceIds.slice().sort(),[fmt+size,...fruits.map(name=>fruit+name)].sort());
   }
   assert.equal(total,122);assert.match(x.$('#panier-total').textContent,/122,00/);assert.equal(x.w.document.querySelectorAll('.ligne').length,6);
   const text=x.$('#panier-lignes').textContent;for(const word of ['2-4 personnes','4-8 personnes','8-12 personnes','Banane','Poire','Ananas'])assert.match(text,new RegExp(word));assert.doesNotMatch(text,/Normale|Maxi/);
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : ancien panier avec la Pizza Nutella « Normale » ou « Maxi » : lignes retirées, jamais tarifées (réponse b20)',async()=>{
  const id='forbach--pizza-nutella',old=id+'--fmt-1100-2000--',fruit=id+'--fruits-nutella--banane';
  const lines=()=>[{id,qty:1,prix:20,choiceIds:[old+'maxi',fruit]},{id,qty:2,prix:11,choiceIds:[old+'normale',fruit]},{id,qty:1,prix:11,choiceIds:[id+'--fmt-parts-1100-2000-3000--8-12-personnes',fruit]}];
  // Deux formes d’enregistrement : l’ancienne (« cart » seul) et l’actuelle (« carts » par restaurant, lue en priorité).
  // Dans la seconde, « cart » est vide : les lignes ne peuvent venir que de « carts.forbach ».
  for(const [forme,saved] of [['cart',{secteur:'forbach',mode:'emporter',cart:lines()}],['carts',{secteur:'forbach',mode:'emporter',cartRestaurantId:'forbach',cart:[],carts:{forbach:lines()}}]]){
   const x=await boot({online,saved});try{
    // Seule la ligne au format actuel reste, au prix de la carte (30 €) et non au prix enregistré.
    assert.equal(x.w.document.querySelectorAll('.ligne').length,1,forme);const stored=JSON.parse(x.w.localStorage.getItem('ocadre-order')),cart=stored.cart;assert.equal(cart.length,1,forme);assert.equal(cart[0].prix,30,forme);
    assert.deepEqual(cart[0].choiceIds.filter(c=>c.includes('--fmt-')),[id+'--fmt-parts-1100-2000-3000--8-12-personnes'],forme);
    assert.equal(stored.carts.forbach.length,1,forme);assert.equal(stored.carts.forbach[0].prix,30,forme);assert.doesNotMatch(JSON.stringify(stored),/fmt-1100-2000--/,forme);
    assert.match(x.$('#panier-total').textContent,/30,00/,forme);assert.match(x.$('#toast').textContent,/2 articles ont été retirés de votre panier : la carte a changé/,forme);assert.equal(x.$('#panier-retraits').hidden,false,forme);
   }finally{x.dom.window.close();}
  }
 });
 test((online?'API':'Statique')+' : panier restauré avec format, extras à jour et anciens produits retirés',async()=>{
  const saved={secteur:'forbach',mode:'emporter',cart:[{id:'forbach--napolitaine',qty:1,prix:0.01,options:{},choiceIds:['forbach--napolitaine--fmt-800-1600-2300--40x60','forbach--napolitaine--extra-viande--jambon','forbach--napolitaine--extra-saumon-saint-jacques-escargots--saumon','forbach--napolitaine--extra-legume-fromage--olives']},{id:'margherita',qty:1,prix:9,choiceIds:[]},{id:'forbach--reine',qty:1,prix:1,choiceIds:['unknown-choice']} ]};
  const x=await boot({online,saved});try{assert.equal(x.w.document.querySelectorAll('.ligne').length,1);assert.match(x.$('#panier-total').textContent,/41,00/);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,41);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart.length,1);assert.match(x.$('#toast').textContent,/2 articles ont été retirés de votre panier : la carte a changé/);assert.equal(x.$('#panier-retraits').hidden,false);assert.equal(x.$('#panier-retraits').textContent,x.$('#toast').textContent);}finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : Forbach, Spéciale base au choix et trois ingrédients inclus, halal et noms communs, calzone selon les triangles de Freyming et options aux montants de Freyming',async()=>{
  const x=await boot({online});try{open(x,'forbach--speciale');speciale(x,'forbach--speciale','fmt-1050-2100-3000',[10.5,21,30]);
   /* marque halal commune aux deux restaurants, même libellé ; noms uniques */
   assert.equal(x.$('.item[data-id="forbach--poivre"] .item__tags').textContent,'Viande halal');assert.equal(x.$('.item[data-id="forbach--salade-poulet-marine-chaud"] .item__tags').textContent,'Viande halal');assert.equal(x.$('.item[data-id="forbach--salade-ocadre"] .item__tags'),null);
   assert.deepEqual(['forbach--arancina-viande','forbach--salade-poulet-marine-chaud','forbach--pizza-nutella'].map(id=>x.$('.item[data-id="'+id+'"] .item__name').textContent.trim()),['Arancini','Poulet mariné','Pizza Nutella']);
   assert.doesNotMatch(x.$('#carte').textContent,/Arancina|Poulet mariné chaud\b(?!,)|Étoile verte/);
   for(const id of ['forbach--bacon','forbach--kansas']){open(x,id);assert.equal(x.w.document.querySelectorAll('#modal-options input[name^="'+id+'--preparation"]').length,0);assert.equal(x.$('input[name="'+id+'--double-pate"]'),null);assert.equal(x.w.document.querySelectorAll('#modal-options input[name^="'+id+'--fmt-"]').length,1);x.$('#modal-close').click();}
   /* n° 1 Napolitaine, prix Forbach 8 / 16 / 23 € : calzone ou pâte épaisse +1 / +2 / +2 €, double pâte +2 / +4 / +6 € */
   const id='forbach--napolitaine',fmt=id+'--fmt-800-1600-2300--',price=()=>x.$('#modal-price').textContent;
   open(x,id);assert.equal(x.$('#choice-'+id+'--calzone--fermee'),null);assert.equal(x.w.document.querySelectorAll('input[name="'+id+'--preparation"]').length,3);
   choose(x,id+'--preparation--calzone');assert.match(price(),/9,00/);choose(x,fmt+'40');assert.match(price(),/18,00/);choose(x,fmt+'40x60');assert.match(price(),/25,00/);
   assert.equal(x.$('#choice-'+id+'--preparation--calzone').checked,true);assert.equal(x.$('#choice-'+id+'--preparation--calzone').disabled,false);assert.equal(x.$('#modal-error').textContent,'');
   choose(x,id+'--preparation--epaisse');assert.match(price(),/25,00/);assert.equal(x.$('#choice-'+id+'--preparation--calzone').checked,false);choose(x,fmt+'40');assert.match(price(),/18,00/);choose(x,fmt+'29');assert.match(price(),/9,00/);
   x.$('#none-'+id+'--preparation').checked=true;x.$('#none-'+id+'--preparation').dispatchEvent(new x.w.Event('change',{bubbles:true}));assert.match(price(),/8,00/);
   choose(x,id+'--double-pate--double');assert.match(price(),/10,00/);choose(x,fmt+'40');assert.match(price(),/20,00/);choose(x,fmt+'40x60');assert.match(price(),/29,00/);choose(x,id+'--double-pate--double',false);
   /* en 40 cm (16 €) : fromage +2 €, noix de Saint-Jacques +6 €, escargots +6 € */
   choose(x,fmt+'40');choose(x,id+'--extra-legume-fromage--mozzarella');assert.match(price(),/18,00/);choose(x,id+'--extra-saumon-saint-jacques-escargots--noix-de-saint-jacques');assert.match(price(),/24,00/);
   assert.equal(x.$('#choice-'+id+'--extra-viande--noix-de-saint-jacques'),null);choose(x,id+'--extra-saumon-saint-jacques-escargots--escargots');assert.match(price(),/30,00/);x.$('#modal-close').click();
   /* triangles de Freyming : n° 14, 21, 31, 33 gagnent le calzone ; le n° 27 Sucuk (réponse B5) l’a comme à Freyming ; n° 16 et n° 29 n’ont que la pâte épaisse */
   for(const p of ['forbach--bolognaise','forbach--orientale','forbach--texane','forbach--poivre','forbach--sucuk']){open(x,p);assert.ok(x.$('#choice-'+p+'--preparation--calzone'),p);assert.ok(x.$('#choice-'+p+'--preparation--epaisse'),p);x.$('#modal-close').click();}
   for(const p of ['forbach--fruits-de-mer','forbach--speciale']){open(x,p);assert.equal(x.$('#choice-'+p+'--preparation-epaisse--calzone'),null,p);assert.equal(x.$('#choice-'+p+'--preparation--calzone'),null,p);assert.ok(x.$('#choice-'+p+'--preparation-epaisse--epaisse'),p);x.$('#modal-close').click();}
   /* flamms : calzone avec le triangle (Tradition 8,50 / 17 / 24,50 €, prix de Freyming), jamais de pâte épaisse ; Poulet et Saint-Jacques sans calzone */
   open(x,'forbach--flamm-tradition');assert.equal(x.$('#choice-forbach--flamm-tradition--preparation-calzone--epaisse'),null);choose(x,'forbach--flamm-tradition--preparation-calzone--calzone');assert.match(price(),/9,50/);choose(x,'forbach--flamm-tradition--fmt-850-1700-2450--40x60');assert.match(price(),/26,50/);x.$('#modal-close').click();
   for(const p of ['forbach--flamm-poulet','forbach--flamm-saint-jacques']){open(x,p);assert.equal(x.w.document.querySelectorAll('#modal-options input[name^="'+p+'--preparation"]').length,0,p);assert.ok(x.$('#choice-'+p+'--double-pate--double'),p);x.$('#modal-close').click();}
  }finally{x.dom.window.close();}
 });
}

test('Carte statique : un plat privé de visuel garde un cadre vide qui le dit, et la note sous la carte le mentionne',async()=>{
 const menu=structuredClone(original);const item=menu.categories[0].items[3];delete item.image;delete item.image_alt;
 const x=await boot({online:false,page:'carte.html',menu});try{const card=x.$('.item[data-id="'+item.id+'"]');assert.ok(card.classList.contains('item--sans-visuel'));assert.equal(card.querySelector('img'),null);assert.equal(card.querySelector('.item__photo--vide').textContent,'Pas encore de photo');assert.equal(x.w.document.querySelectorAll('.item__photo--vide').length,1);assert.equal(x.w.document.querySelectorAll('.item__photo img').length,75);assert.match(x.$('.menu-photo-note').textContent,/Un plat sans visuel n’a pas encore de photo\.$/);}finally{x.dom.window.close();}
});

test('Carte statique complète : neuf familles, 76 plats tous avec photo, prix et toutes les sauces consultables',async()=>{
 const x=await boot({online:false,page:'carte.html'});try{assert.equal(x.w.document.querySelectorAll('.item--lecture').length,76);assert.equal(x.w.document.querySelectorAll('.item__photo img').length,76);assert.deepEqual([x.$('.item[data-id="forbach--sucuk"] img').getAttribute('src'),x.$('.item[data-id="forbach--sucuk"] img').getAttribute('alt')],['http://localhost:3000/assets/img/plats/forbach/sucuk.jpg','Sucuk — visuel d’illustration']);assert.equal(x.w.document.querySelectorAll('.item__photo--vide, .item--sans-visuel').length,0);assert.equal(x.$('.menu-photo-note').textContent,'Visuels d’illustration ; compositions et boissons au choix peuvent varier.');assert.equal(x.w.document.querySelectorAll('.chap').length,9);assert.equal(x.w.document.querySelectorAll('#carte-nav a').length,9);assert.match(x.$('#pates').textContent,/Scampi/);assert.match(x.$('#raviolis').textContent,/Ricotta et épinards/);assert.match(x.$('[data-tarifs-notice]').textContent,/Prix confirmés par le restaurant.*Forbach/);assert.match(x.$('.menu-photo-note').textContent,/Visuels d’illustration/);assert.doesNotMatch(x.$('.menu-photo-note').textContent,/Prix confirmés/);assert.equal(x.$('.item__add'),null);}finally{x.dom.window.close();}
});

test('Une clé de supplément manquante pour le format choisi bloque l’ajout',async()=>{
 const cat=structuredClone(catalogue);delete cat.categories[0].products[0].optionGroups.find(g=>g.id.endsWith('--extra-saumon-saint-jacques-escargots')).choices[0].priceDeltaByFormat['40'];
 const x=await boot({cat});try{open(x,'forbach--napolitaine');choose(x,'forbach--napolitaine--extra-saumon-saint-jacques-escargots--saumon');choose(x,'forbach--napolitaine--fmt-800-1600-2300--40');const saumon=x.$('#choice-forbach--napolitaine--extra-saumon-saint-jacques-escargots--saumon');assert.equal(saumon.checked,false);assert.equal(saumon.disabled,true);assert.match(x.$('#modal-error').textContent,/Non proposé dans ce format.*Saumon/);assert.match(x.$('#modal-price').textContent,/16,00/);assert.match(x.$('[data-choice-price="forbach--napolitaine--extra-saumon-saint-jacques-escargots--saumon"]').textContent,/non proposé dans ce format/);
  choose(x,'forbach--napolitaine--fmt-800-1600-2300--29');assert.equal(saumon.disabled,false);assert.equal(saumon.checked,false);}finally{x.dom.window.close();}
});

for(const online of [false,true]){
 test((online?'API':'Statique')+' : donnée d’essai, un choix déclaré sans montant dans un format y est grisé, retiré et dit',async()=>{
  /* Aucune des deux cartes ne déclare plus de format « non proposé » ; le mécanisme reste, vérifié ici sur une copie modifiée. */
  for(const source of [original,otherMenu])assert.ok(Object.values(source.options).every(g=>g.choix.every(c=>c.unavailableFormats===undefined)));
  const menu=structuredClone(original);for(const key of ['preparation','preparation-calzone','preparation-epaisse'])for(const c of menu.options[key].choix){delete c.priceDeltaByFormat['40x60'];c.unavailableFormats=['40x60'];}
  const x=await boot({online,menu,cat:toApi(menu)});try{const id='forbach--napolitaine',fmt=id+'--fmt-800-1600-2300--';
   open(x,id);choose(x,id+'--preparation--epaisse');choose(x,fmt+'40');assert.match(x.$('#modal-price').textContent,/18,00/);
   choose(x,fmt+'40x60');assert.match(x.$('#modal-price').textContent,/23,00/);assert.match(x.$('[data-choice-price="'+id+'--preparation--calzone"]').textContent,/non proposé dans ce format/);
   assert.match(x.$('#modal-error').textContent,/Non proposé dans ce format.*Pâte épaisse/);assert.equal(x.$('#none-'+id+'--preparation').checked,true);
   for(const c of ['calzone','epaisse']){const input=x.$('#choice-'+id+'--preparation--'+c);assert.equal(input.checked,false);assert.equal(input.disabled,true);}
   choose(x,fmt+'29');assert.equal(x.$('#choice-'+id+'--preparation--calzone').disabled,false);assert.equal(x.$('#modal-error').textContent,'');assert.match(x.$('#modal-price').textContent,/8,00/);
   choose(x,id+'--preparation--calzone');choose(x,fmt+'40x60');assert.match(x.$('#modal-error').textContent,/En calzone/);assert.match(x.$('#modal-price').textContent,/23,00/);
  }finally{x.dom.window.close();}
 });
}

test('Compatibilité des groupes API sans kind, formatKey ou priceDeltaByFormat',async()=>{
 const cat=structuredClone(catalogue);cat.categories[0].products[0].optionGroups=[{id:'legacy',name:'Pâte',isRequired:true,minChoices:1,maxChoices:1,choices:[{id:'classic',name:'Fine',priceDeltaCents:0,isDefault:true},{id:'thick',name:'Épaisse',priceDeltaCents:100}]}];
 const x=await boot({cat});try{open(x,'forbach--napolitaine');choose(x,'thick');assert.match(x.$('#modal-price').textContent,/9,00/);x.$('#modal-ok').click();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,9);}finally{x.dom.window.close();}
});

test('Compatibilité des anciens choix statiques en string[] et priorité des options produit',async()=>{
 const menu=structuredClone(original);menu.options.legacy={label:'Pâte',defaut:'Fine',choix:['Fine','Épaisse']};menu.categories[0].options=['missing'];menu.categories[0].items.forEach(p=>{p.options=p.options||[];});menu.categories[0].items[0].options=['legacy'];
 const x=await boot({online:false,menu});try{open(x,'forbach--napolitaine');choose(x,'forbach--napolitaine--legacy--epaisse');x.$('#modal-ok').click();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,8);assert.match(x.$('#panier-lignes').textContent,/Épaisse/);}finally{x.dom.window.close();}
});

test('Les métadonnées API facultatives affichent minimum, numéro et tarifs absolus des formats',async()=>{
 const cat=structuredClone(catalogue);const p=cat.categories[0].products[0];p.minimumPriceCents=800;p.menuNumber=1;p.halalOnMenu=true;p.priceFormats=[{name:'29 cm',priceCents:800},{name:'40 cm',priceCents:1600},{name:'40 × 60 cm',priceCents:2300}];
 const x=await boot({cat,page:'carte.html'});try{const card=x.$('.item[data-id="forbach--napolitaine"]');assert.match(card.querySelector('.item__price').textContent,/dès 8,00/);assert.match(card.querySelector('.item__formats').textContent,/40 cm · 16,00/);assert.equal(card.querySelector('.item__number').textContent,'1.');assert.equal(card.querySelector('.item__tags').textContent,'Viande halal');}finally{x.dom.window.close();}
});

test('Un prix minimum local incohérent ferme le moteur de commande',async()=>{
 const menu=structuredClone(original);menu.categories[0].items[0].prix_min_cents=1;const x=await boot({online:false,menu});try{assert.equal(x.w.document.documentElement.classList.contains('order-failed'),true);assert.equal(x.$('.item__add'),null);}finally{x.dom.window.close();}
});

test('La limite globale de 50 choix bloque les lignes et paniers restaurés trop larges',async()=>{
 const cat=structuredClone(catalogue);cat.categories[0].products[0].optionGroups=[{id:'many',name:'Extras',isRequired:false,minChoices:0,maxChoices:51,choices:Array.from({length:51},(_,i)=>({id:'extra-'+i,name:'Extra '+i,priceDeltaCents:100}))}];
 const x=await boot({cat});try{open(x,'forbach--napolitaine');x.w.document.querySelectorAll('#modal-options input').forEach(el=>{el.checked=true;});x.$('#modal-ok').click();assert.match(x.$('#modal-error').textContent,/50 choix maximum/);assert.equal(x.w.document.querySelectorAll('.ligne').length,0);choose(x,'extra-50',false);x.$('#modal-ok').click();assert.equal(x.w.document.querySelectorAll('.ligne').length,1);const valid=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0];assert.equal(valid.choiceIds.length,50);assert.equal(valid.prix,58);}finally{x.dom.window.close();}
 const saved={secteur:'forbach',mode:'emporter',cart:[{id:'forbach--napolitaine',qty:1,prix:1,choiceIds:Array.from({length:51},(_,i)=>'extra-'+i)}]};const y=await boot({cat,saved});try{assert.equal(y.w.document.querySelectorAll('.ligne').length,0);}finally{y.dom.window.close();}
});

test('Un produit API destiné à un autre restaurant est refusé avec repli sur la carte locale',async()=>{
 const cat=structuredClone(catalogue);cat.categories[0].products[0].restaurantIds=['merlebach'];const x=await boot({cat});try{assert.equal(x.w.document.querySelectorAll('.item').length,76);assert.equal(x.$('#order-service').textContent,'');assert.match(x.$('.panier__fine').textContent,/Brouillon uniquement/);assert.equal(x.$('#panier-commander span').textContent,'Continuer');assert.ok(x.$('.item[data-id="forbach--napolitaine"]'));assert.equal(x.calls.filter(c=>c.url==='/api/orders').length,0);}finally{x.dom.window.close();}
});

test('Un lien de favori Forbach sélectionne sa carte même si le dernier secteur était ailleurs',async()=>{
 const saved={secteur:'merlebach',mode:'emporter',cart:[]};const x=await boot({saved,query:'?produit=forbach--reine'});try{assert.equal(x.w.document.querySelectorAll('.item').length,76);assert.equal(x.$('[data-secteur="forbach"]').getAttribute('aria-pressed'),'true');assert.equal(x.$('#recherche').value,'Reine');}finally{x.dom.window.close();}
});

for(const online of [false,true]){
 test((online?'API':'Statique')+' : changer de restaurant sépare les cartes et conserve chaque panier',async()=>{
  const x=await boot({online});try{await add(x,1);assert.equal(x.w.document.querySelectorAll('.item').length,76);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].id,'forbach--napolitaine');
   x.$('[data-secteur="merlebach"]').click();await settle();assert.equal(x.w.document.querySelectorAll('.item').length,BETTING);assert.equal(x.$('.item[data-id="forbach--napolitaine"]'),null);assert.equal(x.w.document.querySelectorAll('.ligne').length,0);assert.ok(x.$('.item[data-id="freyming--sucuk"]'));assert.match(x.$('.item[data-id="freyming--sucuk"] .item__price').textContent,/dès 10,50/);
   x.$('.item__add[data-id="freyming--sucuk"]').click();x.$('#modal-ok').click();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].id,'freyming--sucuk');assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,10.5);
   assert.equal(x.$('[data-secteur="saint-avold"]'),null);
   x.$('[data-secteur="forbach"]').click();await settle();assert.equal(x.w.document.querySelectorAll('.item').length,76);assert.equal(x.w.document.querySelectorAll('.ligne').length,1);assert.match(x.$('#panier-lignes').textContent,/Napolitaine/);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,10);
   x.$('[data-secteur="merlebach"]').click();await settle();assert.equal(x.w.document.querySelectorAll('.ligne').length,1);assert.match(x.$('#panier-lignes').textContent,/Sucuk/);
   if(online){assert.ok(x.calls.some(c=>c.url==='/api/menu?restaurantId=merlebach'));assert.ok(!x.calls.some(c=>c.url==='/api/menu?restaurantId=saint-avold'));}
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : le sélecteur de carte affiche la carte de Freyming transcrite du dépliant',async()=>{
  const x=await boot({online,page:'carte.html'});try{const select=x.$('#carte-restaurant');select.value='merlebach';select.dispatchEvent(new x.w.Event('change',{bubbles:true}));await settle();assert.equal(x.w.document.querySelectorAll('.item--lecture').length,BETTING);assert.equal(x.$('#viandes').hidden,false);assert.match(x.$('[data-menu-overview]').textContent,/9 familles · 75 choix · Freyming/);assert.match(x.$('#carte-h1').textContent,/35 pizzas, 9/);assert.match(x.$('[data-menu-intro]').textContent,/carte complète de Freyming, avec ses formats/);assert.doesNotMatch(x.$('[data-menu-intro]').textContent,/Forbach/);assert.equal(x.$('[data-tarifs-notice]').textContent.replace(/[\u00a0\u202f]/g,' '),otherMenu.mention_prix);assert.doesNotMatch(x.w.document.body.textContent,/non daté/);assert.match(x.$('[data-tarifs-notice]').textContent,/Freyming.*à confirmer/);assert.doesNotMatch(x.$('.menu-photo-note').textContent,/Prix/);assert.ok(x.$('#pizzas .more').href.includes('secteur=merlebach'));assert.equal(x.$('.item[data-id="forbach--napolitaine"]'),null);
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : restauration du secteur choisi, rejet des produits Forbach dans le panier voisin',async()=>{
  const saved={secteur:'merlebach',mode:'emporter',cartRestaurantId:'merlebach',cart:[{id:'forbach--napolitaine',qty:1,prix:1,choiceIds:['forbach--napolitaine--fmt-800-1600-2300--29']},{id:'freyming--arancini-viande',qty:1,prix:1,options:{}}]};
  const x=await boot({online,saved});try{assert.equal(x.w.document.querySelectorAll('.item').length,BETTING);assert.equal(x.w.document.querySelectorAll('.ligne').length,1);assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].id,'freyming--arancini-viande');assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,13.8);assert.equal(x.$('[data-secteur="merlebach"]').getAttribute('aria-pressed'),'true');}finally{x.dom.window.close();}
 });
}

/* Freyming : montants du dépliant (docs/carte-2026-12/catalogue.json) et, pour le calzone et la pâte épaisse en 40 × 60 cm,
   réponse du propriétaire du 10 décembre 2026 (+2 €) ; vérifiés à la main dans ces parcours. */
for(const online of [false,true]){
 test((online?'API':'Statique')+' : Freyming, pâte épaisse et calzone à +1 € / +2 € / +2 €, proposés aussi en 40 × 60 cm',async()=>{
  const x=await boot({online});try{const id='freyming--napolitaine',fmt=id+'--fmt-800-1600-2300--';
   await openFreyming(x,id);assert.match(x.$('#modal-price').textContent,/8,00/);
   assert.equal(x.w.document.querySelectorAll('input[name="'+id+'--preparation"]').length,3);
   choose(x,id+'--preparation--calzone');assert.match(x.$('#modal-price').textContent,/9,00/);
   choose(x,id+'--preparation--epaisse');assert.match(x.$('#modal-price').textContent,/9,00/);assert.equal(x.$('#choice-'+id+'--preparation--calzone').checked,false);
   choose(x,fmt+'40');assert.match(x.$('#modal-price').textContent,/18,00/);assert.match(x.$('[data-choice-price="'+id+'--preparation--epaisse"]').textContent,/2,00/);
   /* 40 × 60 cm : 23 € + 2 € ; le choix fait en 40 cm est gardé, rien n’est grisé ni retiré */
   choose(x,fmt+'40x60');assert.match(x.$('#modal-price').textContent,/25,00/);assert.equal(x.$('#modal-error').textContent,'');assert.equal(x.$('#choice-'+id+'--preparation--epaisse').checked,true);
   for(const c of ['calzone','epaisse']){const input=x.$('#choice-'+id+'--preparation--'+c);assert.equal(input.disabled,false);assert.match(x.$('[data-choice-price="'+id+'--preparation--'+c+'"]').textContent,/\+2,00/);assert.doesNotMatch(x.$('[data-choice-price="'+id+'--preparation--'+c+'"]').textContent,/non proposé/);}
   choose(x,fmt+'29');assert.match(x.$('#modal-price').textContent,/9,00/);
   choose(x,id+'--preparation--calzone');assert.match(x.$('#modal-price').textContent,/9,00/);choose(x,fmt+'40');assert.match(x.$('#modal-price').textContent,/18,00/);choose(x,fmt+'40x60');assert.match(x.$('#modal-price').textContent,/25,00/);assert.equal(x.$('#choice-'+id+'--preparation--calzone').checked,true);
   const ok=x.$('#modal-ok'),label=ok.querySelector('span'),amount=ok.querySelector('b');x.$('#modal-qty').value='2';x.$('#modal-qty').dispatchEvent(new x.w.Event('change',{bubbles:true}));
   /* le bouton n’est pas réécrit quand le total change : un clic en cours n’est jamais perdu */
   assert.equal(ok.querySelector('span'),label);assert.equal(ok.querySelector('b'),amount);assert.match(amount.textContent,/50,00/);x.$('#modal-qty').value='1';x.$('#modal-qty').dispatchEvent(new x.w.Event('change',{bubbles:true}));
   /* 40 × 60 cm en calzone : 25 € ; double pâte +6 € ; mozzarella +3 €, jambon +6 €, Saint-Jacques +9 €, escargots +9 € */
   choose(x,id+'--double-pate--double');assert.match(x.$('#modal-price').textContent,/31,00/);
   choose(x,id+'--extra-legume-fromage--mozzarella');choose(x,id+'--extra-viande--jambon');choose(x,id+'--extra-saumon-saint-jacques-escargots--noix-de-saint-jacques');choose(x,id+'--extra-saumon-saint-jacques-escargots--escargots');
   assert.match(x.$('#modal-price').textContent,/58,00/);x.$('#modal-ok').click();assert.equal(JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart[0].prix,58);
   assert.match(x.$('#panier-lignes').textContent,/40 × 60 cm.*En calzone.*Double pâte fromage.*Mozzarella.*Jambon.*Noix de Saint-Jacques.*Escargots/);
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : Freyming, calzone seulement avec le triangle, pâtes, Spéciale, Pizza Nutella et sodas du dépliant',async()=>{
  const x=await boot({online});try{
   await openFreyming(x,'freyming--fruits-de-mer');assert.equal(x.$('#choice-freyming--fruits-de-mer--preparation-epaisse--calzone'),null);assert.ok(x.$('#choice-freyming--fruits-de-mer--preparation-epaisse--epaisse'));x.$('#modal-close').click();
   await openFreyming(x,'freyming--flamm-carbo');assert.equal(x.w.document.querySelectorAll('#modal-options input[name^="freyming--flamm-carbo--preparation"]').length,0);choose(x,'freyming--flamm-carbo--fmt-1050-2100-2950--40x60');assert.match(x.$('#modal-price').textContent,/29,50/);x.$('#modal-close').click();
   await openFreyming(x,'freyming--flamm');choose(x,'freyming--flamm--preparation-calzone--calzone');choose(x,'freyming--flamm--fmt-850-1700-2450--40');assert.match(x.$('#modal-price').textContent,/19,00/);choose(x,'freyming--flamm--fmt-850-1700-2450--40x60');assert.match(x.$('#modal-price').textContent,/26,50/);assert.equal(x.$('#choice-freyming--flamm--preparation-calzone--epaisse'),null);x.$('#modal-close').click();
   for(const id of ['freyming--bacon','freyming--kansas']){await openFreyming(x,id);assert.equal(x.w.document.querySelectorAll('#modal-options input[name^="'+id+'--preparation"]').length,0);assert.equal(x.$('input[name="'+id+'--double-pate"]'),null);assert.equal(x.w.document.querySelectorAll('#modal-options input[name^="'+id+'--fmt-"]').length,1);assert.match(x.$('#modal-price').textContent,/11,00/);x.$('#modal-close').click();}
   assert.match(x.$('.item[data-id="freyming--pates-composer"] .item__price').textContent,/dès 10,80/);await openFreyming(x,'freyming--pates-composer');assert.match(x.$('#modal-price').textContent,/10,80/);
   choose(x,'freyming--pates-composer--fromage-inclus--gratine-au-four');assert.match(x.$('#modal-price').textContent,/11,80/);choose(x,'freyming--pates-composer--sauce-pates--scampi');choose(x,'freyming--pates-composer--deuxieme-fromage--parmesan');assert.match(x.$('#modal-price').textContent,/16,30/);assert.ok(x.$('#choice-freyming--pates-composer--forme-pates--penne-rigate').checked);x.$('#modal-close').click();
   await openFreyming(x,'freyming--raviolis-maison');choose(x,'freyming--raviolis-maison--farce-raviolis--saumon');assert.match(x.$('#modal-price').textContent,/13,50/);x.$('#modal-close').click();
   await openFreyming(x,'freyming--pizza-dessert');assert.match(x.$('#modal-price').textContent,/11,00/);choose(x,'freyming--pizza-dessert--fmt-parts-1100-2000-3000--8-12-personnes');choose(x,'freyming--pizza-dessert--fruit-pizza-dessert--fraise');assert.match(x.$('#modal-price').textContent,/30,00/);x.$('#modal-close').click();
   await openFreyming(x,'freyming--speciale');speciale(x,'freyming--speciale','fmt-1050-2100-3000',[10.5,21,30]);
   assert.equal(x.$('.item[data-id="freyming--poivre"] .item__tags').textContent,'Viande halal');assert.equal(x.$('.item[data-id="freyming--salade-poulet-marine"] .item__tags').textContent,'Viande halal');assert.equal(x.$('.item[data-id="freyming--salade-ocadre"] .item__tags'),null);
   assert.deepEqual(['freyming--arancini-viande','freyming--salade-poulet-marine','freyming--pizza-dessert'].map(id=>x.$('.item[data-id="'+id+'"] .item__name').textContent.trim()),['Arancini','Poulet mariné','Pizza Nutella']);
   await openFreyming(x,'freyming--tiramisu');choose(x,'freyming--tiramisu--parfum-tiramisu--speculos');assert.match(x.$('#modal-price').textContent,/4,00/);x.$('#modal-ok').click();assert.match(x.$('#panier-lignes').textContent,/Speculos/);
   await openFreyming(x,'freyming--maxi-sodas');assert.equal(x.w.document.querySelectorAll('input[name="freyming--maxi-sodas--choix-maxi-sodas"]').length,6);x.$('#modal-close').click();
   x.$('.item__add[data-id="freyming--lambrusco"]').click();/* 16,80 € comme avant, plus la Spéciale ajoutée plus haut (10,50 + 1,00) */assert.match(x.$('#panier-sous-total').textContent,/28,30/);
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : Freyming en lecture, chaque plat a son visuel et le calzone affiche ses trois montants',async()=>{
  const x=await boot({online,page:'carte.html',query:'?restaurant=merlebach'});try{
   assert.equal(x.w.document.querySelectorAll('.item--lecture').length,BETTING);assert.equal(x.w.document.querySelectorAll('.item__photo img').length,BETTING);
   for(const [id,alt] of [['freyming--sucuk','Sucuk'],['freyming--flamm-carbo','Flamm Carbo'],['freyming--salade-parisienne','Parisienne'],['freyming--lambrusco','Lambrusco 75 cl']]){const img=x.$('.item[data-id="'+id+'"] .item__photo img');assert.ok(img,id);assert.ok(img.getAttribute('src').endsWith('assets/img/plats/freyming/'+id.slice('freyming--'.length)+'.jpg'),id);if(!online)assert.equal(img.getAttribute('alt').replace(/[\u00a0\u202f]/g,' '),alt+' — visuel d’illustration',id);}
   assert.equal(x.w.document.querySelectorAll('.item__photo--vide, .item--sans-visuel').length,0);assert.equal(x.$('.menu-photo-note').textContent,'Visuels d’illustration.');
   assert.ok([...x.w.document.querySelectorAll('.item__photo img')].every(img=>img.getAttribute('src').includes('assets/img/plats/freyming/')));
   const card=x.$('.item[data-id="freyming--napolitaine"]');assert.match(card.querySelector('.item__formats').textContent,/29 cm · 8,00.*40 cm · 16,00.*40.?[x×].?60 cm · 23,00/);
   const line=[...card.querySelectorAll('.item__options li')].find(li=>li.textContent.startsWith('En calzone'));assert.match(line.textContent,/29.cm.: \+1,00.*40.cm.: \+2,00.*40.?[x×].?60.cm.: \+2,00/);
   assert.equal(x.$('.item[data-id="freyming--sucuk"] .item__tags').textContent,'Viande halal');assert.equal(x.$('.item[data-id="freyming--salade-poulet-marine"] .item__tags').textContent,'Viande halal');assert.doesNotMatch(x.w.document.body.textContent,/Étoile verte|Pizza dessert|Arancini à la viande/);assert.equal(x.$('.item[data-id="freyming--salade-ocadre"] .item__tags'),null);
   assert.equal(x.$('.item[data-id="freyming--sucuk"] .item__number').textContent,'27.');assert.match(x.$('#desserts').textContent,/Pizza Nutella/);assert.match(x.$('#desserts .chap__list').textContent,/Mousse au chocolat/);assert.ok(x.$('.item[data-id="freyming--mousse-chocolat"] img'));
  }finally{x.dom.window.close();}
 });
}

/* n° 29 Spéciale, règle « jusqu'à 3 au choix, et si plus c'est supplément » : tant qu'une place d'ingrédient inclus est
   libre, le même ingrédient ne peut pas être facturé en supplément ; deux sélections de mêmes noms mais de groupes
   différents donnent deux lignes de panier, lisibles (« Inclus : … · Suppléments : … »). */
for(const online of [false,true])for(const [label,id,fmtKey,base] of [['Forbach','forbach--speciale','fmt-1050-2100-3000',10.5],['Freyming','freyming--speciale','fmt-1050-2100-3000',10.5]]){
 const p=id+'--',inc=p+'speciale-inclus--',olives=p+'extra-legume-fromage--olives',merguez=p+'extra-viande--merguez',escargots=p+'extra-saumon-saint-jacques-escargots--escargots';
 const euro=v=>new RegExp(v.toFixed(2).replace('.',','));
 const openIt=async x=>{if(label==='Forbach')open(x,id);else await openFreyming(x,id);};
 test((online?'API':'Statique')+' : '+label+', Spéciale, aucun supplément facturé tant qu’une place d’ingrédient inclus est libre',async()=>{
  const x=await boot({online});try{await openIt(x);const price=()=>x.$('#modal-price').textContent,el=i=>x.$('#choice-'+i);
   /* légende de la photo : quatre ingrédients visibles, trois inclus */
   assert.equal(x.$('.item[data-id="'+id+'"] .item__example').textContent.replace(/[\u00a0\u202f]/g,' '),'Photo d’illustration : jambon, champignons, poivrons et olives, soit 3 ingrédients inclus et 1 en supplément.');
   /* aucune place prise : les suppléments qui existent parmi les inclus sont grisés et le disent ; les escargots (supplément seulement) restent proposés */
   assert.equal(el(olives).disabled,true);assert.equal(el(merguez).disabled,true);assert.equal(el(escargots).disabled,false);
   assert.match(x.$('[data-choice-price="'+olives+'"]').textContent,/à choisir d’abord parmi les 3 inclus/);assert.match(x.$('[data-choice-price="'+escargots+'"]').textContent,/3,00/);
   /* coché malgré tout : compté parmi les inclus, sans supplément */
   el(olives).disabled=false;choose(x,olives);assert.equal(el(olives).checked,false);assert.equal(el(inc+'olives').checked,true);assert.match(price(),euro(base));assert.match(x.$('#modal-error').textContent,/Compté parmi vos ingrédients inclus, sans supplément : Olives/);
   /* deux places prises : toujours grisé ; trois : les suppléments s'ouvrent, au tarif du format */
   choose(x,inc+'jambon');assert.equal(el(merguez).disabled,true);choose(x,inc+'champignons-frais');assert.equal(el(merguez).disabled,false);assert.equal(el(olives).disabled,false);assert.match(x.$('[data-choice-price="'+merguez+'"]').textContent,/2,00/);
   choose(x,merguez);assert.match(price(),euro(base+2));
   /* une place se libère : le supplément payant devient l'ingrédient inclus */
   choose(x,inc+'olives',false);assert.equal(el(merguez).checked,false);assert.equal(el(inc+'merguez').checked,true);assert.match(price(),euro(base));
   /* deuxième portion d'un ingrédient déjà inclus : acceptée une fois les trois places prises */
   choose(x,merguez);assert.match(price(),euro(base+2));x.$('#modal-ok').click();assert.equal(x.$('#modal').hidden,true);
   const cart=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart;assert.equal(cart.length,1);assert.equal(cart[0].prix,base+2);
   assert.equal(cart[0].label,'29 cm · Sauce tomate · Inclus : Jambon, Merguez, Champignons frais · Suppléments : Merguez');
  }finally{x.dom.window.close();}
 });
 test((online?'API':'Statique')+' : '+label+', Spéciale, mêmes noms inclus ou en supplément : deux lignes de panier au bon prix',async()=>{
  const x=await boot({online});try{const lines=()=>[...x.w.document.querySelectorAll('#panier-lignes .ligne')];
   const add=async(included,paid)=>{await openIt(x);for(const name of included)choose(x,inc+name);for(const c of paid)choose(x,c);x.$('#modal-ok').click();assert.equal(x.$('#modal').hidden,true);};
   await add(['jambon','champignons-frais','olives'],[merguez]);await add(['jambon','champignons-frais','merguez'],[olives]);
   let cart=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart;
   assert.deepEqual(cart.map(l=>[l.qty,l.prix]),[[1,base+2],[1,base+1]]);
   assert.match(cart[0].label,/Inclus : .*Olives.* · Suppléments : Merguez$/);assert.match(cart[1].label,/Inclus : .*Merguez.* · Suppléments : Olives$/);assert.notEqual(cart[0].key,cart[1].key);
   assert.equal(lines().length,2);assert.match(lines()[0].textContent.replace(/[\u00a0\u202f]/g,' '),/Inclus : .*Suppléments : Merguez/);
   /* la même sélection une seconde fois : même ligne, quantité 2 ; sans supplément : une troisième ligne */
   await add(['jambon','champignons-frais','merguez'],[olives]);await add(['olives'],[]);
   cart=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart;assert.deepEqual(cart.map(l=>[l.qty,l.prix]),[[1,base+2],[2,base+1],[1,base]]);assert.equal(cart[2].label,'29 cm · Sauce tomate · Inclus : Olives');
  }finally{x.dom.window.close();}
 });
}
test('Panier enregistré : Spéciale avec un supplément facturé alors qu’une place incluse est libre, ou avec les anciens choix, retirée',async()=>{
 const p='forbach--speciale--',ok=[p+'fmt-1050-2100-3000--29',p+'speciale-base--sauce-tomate'];
 const saved={secteur:'forbach',mode:'emporter',cart:[
  {id:'forbach--speciale',qty:1,prix:11.5,options:{},choiceIds:[...ok,p+'extra-legume-fromage--olives']},
  {id:'forbach--speciale',qty:1,prix:10.5,options:{},choiceIds:[p+'fmt-1050-2100-3000--29',...['jambon','champignons-frais','poivrons','olives'].map(n=>p+'speciale-quatre--'+n)]},
  {id:'forbach--speciale',qty:1,prix:0.01,options:{},choiceIds:[...ok,p+'speciale-inclus--olives']},
  {id:'forbach--speciale',qty:2,prix:0.01,options:{},choiceIds:[p+'speciale-inclus--olives',...ok]}]};
 const x=await boot({online:false,saved});try{
  const cart=JSON.parse(x.w.localStorage.getItem('ocadre-order')).cart;
  assert.deepEqual(cart.map(l=>[l.qty,l.prix,l.label]),[[3,10.5,'29 cm · Sauce tomate · Inclus : Olives']]);assert.match(x.$('#panier-retraits').textContent,/2 articles ont été retirés/);
 }finally{x.dom.window.close();}
});

/* Frais de livraison par paliers (réponses du propriétaire du 10 décembre 2026) : 5 € sous 25 €, 4 € de 25 à moins de 30 €,
   3 € de 30 à moins de 35 €, 2 € de 35 à moins de 40 €, offerte dès 40 € ; borne basse incluse ; palier lu sur le montant
   des plats avant frais ; aucun minimum. Un article sans option reçoit le prix voulu pour tomber sur chaque borne. */
const FEES=[[2499,500],[2500,400],[2999,400],[3000,300],[3499,300],[3500,200],[3999,200],[4000,0]];
const euros=cents=>new RegExp((cents/100).toFixed(2).replace('.',',')+'\\s€$');
const priced=(online,cents)=>{
 if(online){const cat=structuredClone(catalogue);cat.categories.flatMap(c=>c.products).find(p=>p.id==='forbach--eau-50').basePriceCents=cents;return {cat};}
 const menu=structuredClone(original);const item=menu.categories.flatMap(c=>c.items).find(i=>i.id==='forbach--eau-50');item.prix=cents/100;item.prix_min_cents=cents;return {online:false,menu};
};
for(const online of [false,true])test((online?'API':'Statique')+' : frais de livraison par paliers, bornes incluses, sans minimum, prochain palier annoncé',async()=>{
 for(const [cents,fee] of FEES){
  const x=await boot(priced(online,cents));try{
   x.$('[data-secteur="forbach"]').click();await settle();x.$('.item__add[data-id="forbach--eau-50"]').click();if(x.$('#modal-ok')&&x.$('#modal').open!==false&&!x.w.document.querySelectorAll('.ligne').length)x.$('#modal-ok').click();await settle();
   assert.equal(x.w.document.querySelectorAll('.ligne').length,1,String(cents));
   assert.match(x.$('#panier-sous-total').textContent,euros(cents),String(cents));
   if(fee)assert.match(x.$('#panier-livraison').textContent,euros(fee),String(cents));else assert.equal(x.$('#panier-livraison').textContent,'Offerte',String(cents));
   assert.match(x.$('#panier-total').textContent,euros(cents+fee),String(cents));
   const warn=x.$('#panier-minimum');assert.doesNotMatch(warn.textContent,/Minimum de commande/);
   const next=FEES.find(([from,nextFee])=>from>cents&&nextFee<fee);
   if(next){assert.equal(warn.hidden,false,String(cents));assert.match(warn.textContent.replace(/[  ]/g,' '),new RegExp('^Plus que '+((next[0]-cents)/100).toFixed(2).replace('.',',')+' € pour '+(next[1]?'une livraison à '+(next[1]/100).toFixed(2).replace('.',',')+' €':'la livraison offerte')+'\\.$'),String(cents));}
   else assert.equal(warn.hidden,true,String(cents));
   assert.equal(x.$('#panier-commander').disabled,false,String(cents));
   /* à emporter : jamais de frais */
   x.$('[data-mode="emporter"]').click();await settle();assert.match(x.$('#panier-total').textContent,euros(cents),String(cents));assert.equal(x.$('#panier-livraison-row').hidden,true);
  }finally{x.dom.window.close();}
 }
});
test('Barème de livraison affiché en entier pour le restaurant choisi, hors ligne comme en ligne',async()=>{
 for(const online of [false,true]){const x=await boot({online});try{
  x.$('[data-secteur="forbach"]').click();await settle();const text=x.w.document.body.textContent.replace(/[  ]/g,' ');
  assert.match(text,/5 € pour moins de 25 € de commande ; 4 € de 25 € à moins de 30 € ; 3 € de 30 € à moins de 35 € ; 2 € de 35 € à moins de 40 € ; offerte à partir de 40 € de commande/);
  assert.match(text,/Frais calculés sur le montant des plats, avant frais\./);assert.doesNotMatch(text,/Minimum de commande|15,00 €|gratuite dès/);
 }finally{x.dom.window.close();}}
});
/* Réponse A12 : tant que la commande n'est pas ouverte ici, un bouton mène au site de commande actuel du restaurant. */
const OCADRE={forbach:'https://ocadre.com/pizzeria-forbach-ocadre/',merlebach:'https://ocadre.com/pizzeria-merlebach-ocadre/'};
const ocadre=x=>[...x.w.document.querySelectorAll('[data-commande-ocadre]')].map(box=>({hidden:box.hidden,links:[...box.querySelectorAll('a')].map(a=>[a.dataset.ocadreLien,a.getAttribute('href'),a.target,a.rel,a.textContent.replace(/\s+/g,' ').trim()]),note:box.textContent.replace(/[  ]/g,' ')}));
test('Commander sur ocadre.com : les deux restaurants sans choix, puis celui du restaurant choisi, nouvel onglet',async()=>{
 for(const [page,blocks] of [['commander.html',4],['carte.html',1]])for(const online of [false,true]){
  const x=await boot({online,enabled:false,page});try{
   let boxes=ocadre(x);assert.equal(boxes.length,blocks,page);
   /* la carte en lecture affiche toujours un restaurant (Forbach par défaut) : un seul bouton, le sien */
   if(page==='carte.html')for(const box of boxes)assert.deepEqual(box.links,[['forbach',OCADRE.forbach,'_blank','noopener','Commander sur ocadre.com']]);
   else for(const box of boxes){assert.equal(box.hidden,false);assert.deepEqual(box.links.map(l=>l.slice(0,4)),[['forbach',OCADRE.forbach,'_blank','noopener'],['merlebach',OCADRE.merlebach,'_blank','noopener']]);assert.deepEqual(box.links.map(l=>l[4]),['Commander sur ocadre.com · Forbach','Commander sur ocadre.com · Freyming']);
    assert.match(box.note,/La commande n’est pas encore ouverte sur ce site\. Ces boutons ouvrent le site de commande actuel d’O’Cadre \(ocadre\.com\) dans un nouvel onglet\. Le panier préparé ici n’y est pas transféré\./);}
   for(const id of ['merlebach','forbach']){
    if(page==='commander.html')x.$('[data-secteur="'+id+'"]').click();else{const select=x.$('#carte-restaurant');select.value=id;select.dispatchEvent(new x.w.Event('change',{bubbles:true}));}
    await settle();boxes=ocadre(x);assert.equal(boxes.length,blocks);
    for(const box of boxes){assert.equal(box.hidden,false);assert.deepEqual(box.links,[[id,OCADRE[id],'_blank','noopener','Commander sur ocadre.com']]);assert.match(box.note,/Ce bouton ouvre le site de commande actuel d’O’Cadre/);assert.match(box.links.length&&x.w.document.querySelector('[data-commande-ocadre] a').getAttribute('aria-label'),new RegExp('restaurant de '+(id==='forbach'?'Forbach':'Freyming')+' \\(nouvel onglet\\)'));}
   }
  }finally{x.dom.window.close();}
 }
});
test('Commander sur ocadre.com : masqué quand la commande est ouverte ici ; une adresse inattendue n’est jamais proposée',async()=>{
 let x=await boot({enabled:true});try{x.$('[data-secteur="forbach"]').click();await settle();for(const box of ocadre(x))assert.equal(box.hidden,true);}finally{x.dom.window.close();}
 const menu=structuredClone(original);menu.secteurs[0].espace_client='https://exemple.test/forbach/';
 x=await boot({online:false,menu});try{x.$('[data-secteur="forbach"]').click();await settle();for(const box of ocadre(x))assert.equal(box.hidden,true);
  x.$('[data-secteur="merlebach"]').click();await settle();for(const box of ocadre(x))assert.deepEqual(box.links.map(l=>l[1]),[OCADRE.merlebach]);}finally{x.dom.window.close();}
});
/* Lien direct commander.html?secteur=… : la page défile jusqu'à la carte ; le bouton y est aussi, comme à l'étape Coordonnées. */
test('Commander sur ocadre.com : présent dans la carte de l’étape 2 et dans l’étape Coordonnées ; ticket sans « Prix indicatifs »',async()=>{
 const x=await boot({online:false,auth:false});try{await add(x);
  for(const sel of ['#carte .commande-ocadre--carte','#etape-coordonnees .commande-ocadre--coordonnees']){const box=x.$(sel);assert.ok(box,sel);assert.equal(box.hidden,false,sel);assert.deepEqual([...box.querySelectorAll('a')].map(a=>[a.getAttribute('href'),a.target,a.rel]),[[OCADRE.forbach,'_blank','noopener']],sel);}
  assert.doesNotMatch(x.$('.panier__fine').textContent,/Prix indicatifs/);
  x.$('#panier-commander').click();await settle();x.$('#heure').selectedIndex=1;x.$('#prenom').value='Camille';x.$('#nom').value='Test';x.$('#telephone').value='0612345678';x.$('#adresse').value='40 rue Test';x.$('#cp2').value='57600';x.$('#ville').value='Forbach';submit(x);await settle();
  const confirm=x.$('#confirmation');assert.match(confirm.querySelector('.ticket__note').textContent,/^Le restaurant confirme la commande et le total\./);assert.doesNotMatch(confirm.textContent,/Prix indicatifs/);
  /* hors ligne, le bloc ocadre.com mène déjà à l'espace client du restaurant : pas de second lien vers la même adresse */
  assert.deepEqual([...confirm.querySelectorAll('a[href="'+OCADRE.forbach+'"]')].map(a=>a.textContent.trim()),['Commander sur ocadre.com']);
 }finally{x.dom.window.close();}
});
test('Mention sous les prix : celle de la carte affichée, sans « non daté »',async()=>{
 for(const page of ['commander.html','carte.html']){const x=await boot({online:false,page});try{
  const notice=()=>x.$('[data-tarifs-notice], #tarifs-notice').textContent.replace(/[  ]/g,' ');
  if(page==='commander.html')x.$('[data-secteur="forbach"]').click();await settle();assert.equal(notice(),original.mention_prix);
  if(page==='commander.html')x.$('[data-secteur="merlebach"]').click();else{const select=x.$('#carte-restaurant');select.value='merlebach';select.dispatchEvent(new x.w.Event('change',{bubbles:true}));}
  await settle();assert.equal(notice(),otherMenu.mention_prix);assert.doesNotMatch(x.w.document.body.textContent,/non daté/);
 }finally{x.dom.window.close();}}
});
