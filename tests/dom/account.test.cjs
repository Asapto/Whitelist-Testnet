/* Parcours du véritable compte.html + api.js + account.js, sans réseau ni données réelles.
   jsdom ne navigue pas : seule location.assign est interceptée par le harnais. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const web = path.resolve(__dirname, '../../web');
const html = fs.readFileSync(path.join(web, 'compte.html'), 'utf8');
const client = fs.readFileSync(path.join(web, 'assets/js/api.js'), 'utf8');
const accountSource = fs.readFileSync(path.join(web, 'assets/js/account.js'), 'utf8');
assert.ok(accountSource.includes('location.assign(checkout);'), 'Le harnais intercepte uniquement la navigation Stripe.');
const account = accountSource.replace('location.assign(checkout);', 'window.__lastNavigation = checkout;');

function fixture() {
  return {
    user: { id: 'user-test', email: 'compte@example.test', name: 'Camille Test', phone: null, isAdmin: false, createdAt: '2026-12-09T10:00:00Z' },
    favorites: [], addresses: [], calls: [], invalidLogin: false, expiredSession: false, settingsUnavailable: false, session: false, csrfToken: 'fixture-csrf-token-32-characters-long',
    checkoutURL: 'https://checkout.stripe.com/c/pay/cs_test_fixture',
    order: { id: 'order-test', orderNumber: 42, status: 'PENDING', paymentStatus: 'pending', mode: 'DELIVERY', restaurant: { id: 'forbach', name: "O'Cadre Forbach", city: 'Forbach', phone: '0387875432' }, slotStart: '2026-12-09T18:00:00Z', slotEnd: '2026-12-09T18:15:00Z', deliveryAddress: { street: '1 rue du Test', postalCode: '57600', city: 'Forbach', instructions: 'Étage 2' }, contactPhone: '0612345678', customerName: 'Camille Test', note: null, items: [{ id: 'line-test', productId: 'forbach--napolitaine', productName: 'Napolitaine', imageUrl: null, basePriceCents: 800, choices: [{ groupName: 'Format', choiceName: '29 cm', priceDeltaCents: 0 }], unitPriceCents: 800, quantity: 2, lineTotalCents: 1600 }], subtotalCents: 1600, supplementsCents: 0, deliveryFeeCents: 250, totalCents: 1850, createdAt: '2026-12-09T10:00:00Z', updatedAt: '2026-12-09T10:00:00Z' }
  };
}
function response(data, status = 200) { return { ok: status >= 200 && status < 300, status, json: async () => structuredClone(data) }; }
function createBrowser(db, url = 'http://localhost:3000/compte.html?retour=commande') {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  w.confirm = () => true;
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { if (this.open) { this.open = false; this.dispatchEvent(new w.Event('close')); } };
  w.fetch = async (input, options) => {
    const u = new URL(input, w.location.href), p = u.pathname.replace(/^\/api/, '');
    const method = options.method || 'GET';
    const body = options.body ? JSON.parse(options.body) : undefined;
    db.calls.push({ path: p, query: u.search, method, body, authorization: options.headers.Authorization, csrf: options.headers['X-CSRF-Token'], web: options.headers['X-Ocadre-Web'] });
    assert.equal(options.headers.Authorization,undefined,'Le site ne transmet aucun JWT');
    assert.equal(options.headers['X-Ocadre-Web'],'1');
    if (p === '/settings') return db.settingsUnavailable ? response({ message: 'Service indisponible.' }, 503) : response({ tarifsValides: false, ordersEnabled: false, paymentsEnabled: true });
    if (p === '/auth/web/session') return db.session&&!db.expiredSession?response({user:db.user,csrfToken:db.csrfToken}):response({message:'Session absente'},401);
    if (p === '/auth/web/login') { if(db.invalidLogin)return response({ message: 'E-mail ou mot de passe incorrect.' },401);db.session=true;return response({csrfToken:db.csrfToken,user:db.user}); }
    if (p === '/auth/web/signup') { db.user.name = body.name; db.session=true;return response({csrfToken:db.csrfToken,user:db.user}); }
    if (!db.session || db.expiredSession) return response({ message: 'Session expirée.' }, 401);
    if(method!=='GET')assert.equal(options.headers['X-CSRF-Token'],db.csrfToken,'Toutes mutations session protégées par CSRF');
    if(p==='/auth/web/logout'){db.session=false;return response({success:true});}
    if (p === '/auth/me') return response({ user: db.user });
    if (p === '/profile' && method === 'PATCH') { Object.assign(db.user, body); return response({ user: db.user }); }
    if (p === '/menu' && u.searchParams.get('restaurantId') === 'merlebach') return response({categories:[{id:'pizzas',products:[{id:'margherita',name:'Margherita',description:'Tomate et mozzarella',basePriceCents:850,isAvailable:true}]}]});
    if (p === '/menu' && u.searchParams.get('restaurantId') === 'forbach') return response({ categories: [{ id: 'pizzas', products: [
      { id: 'forbach--napolitaine', name: 'Napolitaine', description: 'Sauce tomate, fromage, pepperoni, jambon, champignons et olives', basePriceCents: 800, isAvailable: true, imageUrl: null },
      { id: 'reine', name: '<img src=x onerror=alert(1)>', description: 'Jambon et champignons', basePriceCents: 1100, isAvailable: false, imageUrl: 'javascript:alert(1)' }
    ] }] });
    if (p === '/favorites') return response({ productIds: db.favorites });
    if (p.startsWith('/favorites/')) { const id = decodeURIComponent(p.split('/').pop()); db.favorites = method === 'DELETE' ? db.favorites.filter(x => x !== id) : [...new Set([...db.favorites, id])]; return response({ productId: id, isFavorite: method !== 'DELETE' }); }
    if (p === '/addresses' && method === 'GET') { if(db.delayAddresses)return new Promise(resolve=>{db.resolveAddresses=()=>resolve(response({items:[{id:'old-address',label:'Ancien domicile',street:'99 rue Privée',postalCode:'57600',city:'Forbach'}]}));});return response({ items: db.addresses }); }
    if (p === '/addresses' && method === 'POST') { const a = { id: 'address-test', ...body, createdAt: '2026-12-09T10:00:00Z' }; db.addresses.push(a); return response(a); }
    if (p.startsWith('/addresses/') && method === 'PATCH') { Object.assign(db.addresses[0], body); return response(db.addresses[0]); }
    if (p.startsWith('/addresses/') && method === 'DELETE') { db.addresses = []; return response({ success: true }); }
    if (p === '/orders') { const o = db.order; return response({ items: [{ ...o, restaurantName: o.restaurant.name, itemCount: 2, firstItemImageUrl: null }] }); }
    if (p === '/orders/order-test') return response(db.order);
    if (p === '/orders/order-test/checkout' && method === 'POST') return response({ checkoutUrl: db.checkoutURL });
    throw new Error('Route de fixture absente : ' + method + ' ' + p);
  };
  w.eval(client);
  w.eval(account);
  return { dom, w, errors, $: id => w.document.getElementById(id) };
}
const pause = () => new Promise(resolve => setTimeout(resolve, 5));
async function until(fn, label) { for (let i = 0; i < 250; i++) { if (fn()) return; await pause(); } throw new Error('Attente dépassée : ' + label); }
function submit(w, form) { form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); }
function clickText(w, scope, text) {
  const b = [...scope.querySelectorAll('button')].find(x => x.textContent === text);
  assert.ok(b, 'Bouton trouvé : ' + text); b.click(); return b;
}
function set($, id, value) { $(id).value = value; }
const results = [];
async function main() {
  const db = fixture(), b = createBrowser(db), { w, $ } = b;
  try {
    await until(() => db.calls.some(c => c.path === '/settings')&&!$('auth-submit').disabled, 'réglages et session vérifiés');
    assert.equal($('account-auth').hidden, false); assert.equal($('account-dashboard').hidden, true);
    db.invalidLogin = true;
    set($, 'auth-email', db.user.email); set($, 'auth-password', 'mauvais-pass');
    submit(w, $('auth-form'));
    await until(() => $('account-message').textContent.includes('incorrect'), 'erreur authentification');
    assert.equal(w.OcadreAPI.isAuthenticated(), false); results.push('Erreur de connexion affichée, aucune session créée');
    db.invalidLogin = false;
    w.document.querySelector('[data-auth-mode=signup]').click();
    assert.equal($('auth-name').required, true); assert.equal($('auth-password').minLength, 8);
    set($, 'auth-name', 'Camille Test'); set($, 'auth-password', 'fixture-password');
    submit(w, $('auth-form'));
    await until(() => !$('account-dashboard').hidden && $('orders-list').textContent.includes('42'), 'inscription puis chargement compte');
    assert.equal($('auth-password').value, ''); assert.equal($('account-return').hidden, false);
    assert.equal(w.sessionStorage.getItem('ocadre-session'), null);
    assert.ok(db.calls.some(c => c.path === '/auth/me' && c.authorization === undefined));
    assert.equal($('account-prices').hidden, false); results.push('Inscription, session, données profil et tarifs indicatifs');

    w.document.querySelector('[data-panel=profile]').click();
    set($, 'profile-name', 'Camille Modifié'); set($, 'profile-phone', '0612345678');
    submit(w, $('profile-form'));
    await until(() => $('account-message').textContent === 'Profil enregistré.', 'profil sauvegardé');
    assert.equal(db.user.name, 'Camille Modifié'); assert.equal(db.user.phone, '0612345678');
    results.push('Mise à jour du profil transmise et affichée');

    w.document.querySelector('[data-panel=addresses]').click();
    await until(() => $('addresses-list').textContent.includes('première adresse'), 'adresses vides');
    $('address-new').click(); assert.equal($('address-dialog').open, true);
    set($, 'address-label', 'Maison'); set($, 'address-street', '1 rue du Test'); set($, 'address-postal', '57600'); set($, 'address-city', 'Forbach'); set($, 'address-instructions', 'Étage 2');
    submit(w, $('address-form'));
    await until(() => !$('address-dialog').open && $('addresses-list').textContent.includes('Maison'), 'adresse ajoutée');
    assert.equal(db.addresses[0].isDefault, true);
    clickText(w, $('addresses-list'), 'Modifier'); assert.equal($('address-street').value, '1 rue du Test');
    set($, 'address-label', 'Bureau'); submit(w, $('address-form'));
    await until(() => !$('address-dialog').open && $('addresses-list').textContent.includes('Bureau'), 'adresse modifiée');
    w.confirm = () => false; clickText(w, $('addresses-list'), 'Supprimer'); await pause(); assert.equal(db.addresses.length, 1);
    w.confirm = () => true; clickText(w, $('addresses-list'), 'Supprimer');
    await until(() => db.addresses.length === 0 && $('addresses-list').textContent.includes('première adresse'), 'adresse supprimée');
    results.push('Création, édition, annulation et suppression d’adresse');

    w.document.querySelector('[data-panel=favorites]').click();
    await until(() => $('favorites-list').textContent.includes('Vos favoris vous attendent'), 'favoris vides');
    $('favorites-browse').click();
    assert.equal($('favorites-list').querySelectorAll('article').length, 3);
    assert.equal($('favorites-list').querySelectorAll('img').length, 0, 'Image nulle et URL javascript refusées');
    assert.ok($('favorites-list').textContent.includes('<img src=x onerror=alert(1)>'), 'Contenu API rendu en texte');
    const first = $('favorites-list').querySelector('article'); clickText(w, first, 'Ajouter aux favoris');
    await until(() => db.favorites.includes('forbach--napolitaine') && $('favorites-list').textContent.includes('Retirer des favoris'), 'favori ajouté');
    assert.ok($('favorites-list').querySelector('a').href.endsWith('commander.html?secteur=forbach&produit=forbach--napolitaine'));
    clickText(w, $('favorites-list'), 'Retirer des favoris'); await until(() => db.favorites.length === 0, 'favori retiré');
    set($, 'favorite-search', 'aucun-plat'); $('favorite-search').dispatchEvent(new w.Event('input'));
    assert.ok($('favorites-list').textContent.includes('Aucun plat'));
    results.push('Favoris ajout/retrait, recherche et protection du contenu API');

    w.document.querySelector('[data-panel=orders]').click();
    await until(() => $('orders-list').textContent.includes('Voir la commande'), 'commandes');
    clickText(w, $('orders-list'), 'Voir la commande');
    await until(() => $('order-detail').textContent.includes('Payer 18,50'), 'détail paiement');
    assert.equal($('order-dialog').open, true); assert.ok($('order-detail').textContent.includes('Format : 29 cm'));
    db.checkoutURL = 'https://checkout.stripe.com.evil.test/pay';
    clickText(w, $('order-detail'), 'Payer 18,50 €');
    await until(() => $('order-message').textContent.includes('invalide'), 'refus URL paiement');
    assert.equal(w.__lastNavigation, undefined);
    db.checkoutURL = 'https://checkout.stripe.com/c/pay/cs_test_fixture';
    clickText(w, $('order-detail'), 'Payer 18,50 €');
    await until(() => w.__lastNavigation, 'navigation paiement valide');
    assert.equal(w.__lastNavigation, db.checkoutURL);
    assert.ok(db.calls.some(c => c.path.endsWith('/checkout') && c.query === '?client=web'));
    db.order.status = 'PREPARING'; db.order.paymentStatus = 'paid';
    clickText(w, $('order-detail'), 'Actualiser le suivi');
    await until(() => $('order-detail').textContent.includes('En préparation'), 'suivi actualisé');
    assert.equal([...$('order-detail').querySelectorAll('button')].some(x => x.textContent.startsWith('Payer ')), false);
    results.push('Détail et suivi commande, paiement web valide, refus URL malveillante');

    $('order-dialog').close(); $('account-logout').click();
    await until(() => $('account-dashboard').hidden, 'déconnexion');
    assert.equal(w.OcadreAPI.isAuthenticated(), false); assert.equal(w.sessionStorage.getItem('ocadre-session'), null);
    assert.equal($('orders-list').children.length, 0); assert.equal($('profile-name').value, '');
    results.push('Déconnexion et effacement des données visibles');
    assert.deepEqual(b.errors, []);
  } finally { b.dom.window.close(); }

  const expired = fixture(); expired.expiredSession = true;
  const e = createBrowser(expired);
  try {
    e.w.OcadreAPI.login({ csrfToken: expired.csrfToken, user: expired.user });
    await until(() => !e.w.OcadreAPI.isAuthenticated(), 'session expirée effacée');
    assert.equal(e.$('account-auth').hidden, false); assert.equal(e.$('account-dashboard').hidden, true);
    results.push('Session expirée : retour au formulaire, jeton effacé');
  } finally { e.dom.window.close(); }

  const unavailable = fixture(); unavailable.settingsUnavailable = true;
  const u = createBrowser(unavailable);
  try { await until(() => u.$('account-message').textContent.includes('momentanément indisponible'), 'service indisponible'); results.push('Indisponibilité du service signalée sans faux succès'); }
  finally { u.dom.window.close(); }

  const f = createBrowser(fixture(), 'file:///C:/test/compte.html');
  try { assert.equal(f.$('auth-submit').disabled, true); assert.ok(f.$('account-message').textContent.includes('momentanément indisponible')); results.push('Ouverture fichier : connexion désactivée avec explication'); }
  finally { f.dom.window.close(); }

  const delayed=fixture();delayed.session=true;const race=createBrowser(delayed);
  try{
    await until(()=>!race.$('account-dashboard').hidden&&race.$('orders-list').textContent.includes('42'),'session restaurée par cookie');
    delayed.delayAddresses=true;race.w.document.querySelector('[data-panel=addresses]').click();await until(()=>delayed.resolveAddresses,'requête adresses retardée');
    race.w.sessionStorage.setItem('ocadre-last-order',JSON.stringify({client:{telephone:'0612345678'}}));
    race.$('account-logout').click();await until(()=>race.$('account-dashboard').hidden,'déconnexion pendant requête');
    delayed.resolveAddresses();await pause();
    assert.equal(race.$('addresses-list').children.length,0);assert.equal(race.$('account-email').textContent,'');assert.equal(race.$('account-greeting').textContent,'');assert.equal(race.$('order-detail').children.length,0);assert.equal(race.w.sessionStorage.getItem('ocadre-last-order'),null);
    assert.equal(race.w.document.body.textContent.includes('99 rue Privée'),false);assert.deepEqual(race.errors,[]);
    results.push('Réponse périmée après déconnexion ignorée, PII et ancien ticket effacés');
  }finally{race.dom.window.close();}
  console.log(JSON.stringify({ passed: results.length, checks: results }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });

