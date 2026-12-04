/* O’Cadre v7 : test de fumée du moteur de commande et de la page Commander (développeur A).
   Playwright, Chromium. Serveur local lancé depuis la racine du site :
     python3 -m http.server 8931 --bind 127.0.0.1
     node docs/tests/fumee-commande.js [http://127.0.0.1:8931] [dossier des captures]
   Les prix attendus du tableau SPEC § 5.1 sont écrits ici (valeurs de contrôle) ; tous les autres sont lus
   dans menu.json par l’API. Se termine par « no errors » (code 0) ou par la liste des écarts (code 1). */
const path = require('path');
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8931';
const SHOTS = process.argv[3] || path.join(require('os').tmpdir(), 'ocadre-fumee-commande');

const errors = [];
const log = (...a) => console.log(...a);
const need = (ok, what) => { if (!ok) errors.push('ASSERT ' + what); return ok; };
const plat = s => String(s).replace(/[  ]/g, ' ').replace(/‑/g, '-').replace(/’/g, "'");
const eur = n => n.toFixed(2).replace('.', ',') + ' €';

/* sélections de travail */
const SEL = {
  reine29: { type: 'produit', id: 'pizza-02-reine', format: '29' },
  dyn40: { type: 'produit', id: 'pizza-17-dynamite', format: '40', pate: 'calzone', supplements: [{ ingredient: 'champignons' }] },
  sic4060: { type: 'produit', id: 'pizza-03-sicilienne', format: '40x60', pate: 'double' },
  speciale: { type: 'speciale', id: 'pizza-29-speciale', format: '29', ingredients: ['chorizo', 'poivrons', 'oignons', 'chèvre'] },
  kansas: { type: 'produit', id: 'pizza-35-kansas', format: '29' },
  flamm: { type: 'produit', id: 'flamm-gratinee', format: '40' },
  pates: { type: 'pates', base: 'pates', choix: 'Penne', sauce: 'sauce-carbonara', fromages: ['parmesan', 'emmental'] },
  mousse: { type: 'produit', id: 'dessert-mousse-au-chocolat', format: 'unique' },
  raviolis: { type: 'pates', base: 'raviolis', choix: 'Saumon', sauce: 'sauce-4-fromages', fromages: ['mozzarella'], gratine: true },
  tiramisu: { type: 'produit', id: 'dessert-tiramisu', format: 'unique', choix: 'speculos' },
  sodas: { type: 'produit', id: 'boisson-sodas-33-cl', format: 'unique', choix: 'Coca-Cola' },
};

async function nouvellePage(b, vp, opts) {
  const mob = vp.w < 900;
  const ctx = await b.newContext(Object.assign({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, hasTouch: mob, isMobile: mob, locale: 'fr-FR' }, opts || {}));
  await ctx.addInitScript(() => { try { localStorage.setItem('ocadre-cookies-ok', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  const reqs = [];
  p.on('pageerror', e => errors.push(vp.tag + ' pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(vp.tag + ' console: ' + m.text()); });
  p.on('request', r => reqs.push(r.url()));
  return { ctx, p, reqs };
}
const pret = p => p.evaluate(() => window.OCadre.commande.pret.then(() => true));
const api = (p, fn, arg) => p.evaluate(new Function('arg', 'var A = window.OCadre.commande; return (' + fn + ')(A, arg);'), arg);
const shot = (p, tag, nom, full) => p.screenshot({ path: path.join(SHOTS, `commande-${tag}-${nom}.png`), fullPage: full !== false });
async function sansDebordement(p, tag, etat) {
  const d = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  need(d.sw <= d.cw, `${tag} ${etat} : débordement horizontal (${d.sw} > ${d.cw})`);
}
/* cibles visibles de l’application sous 44 px (hors liens dans une phrase) */
async function cibles(p, tag, etat) {
  const petits = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#commande-app button, #commande-app a.btn, #commande-app input:not([type=radio]), #commande-app .radios label, #commande-app .cm-ligne a'))
    .filter(el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && !el.closest('[hidden]') && !el.closest('.slots-native'); })
    .map(el => { const r = el.getBoundingClientRect(); let h = r.height, w = r.width; const a = getComputedStyle(el, '::after'); if (a.content !== 'none' && a.position === 'absolute') { h -= Math.min(0, parseFloat(a.top) || 0) + Math.min(0, parseFloat(a.bottom) || 0); } /* zone de toucher élargie par un ::after à marges négatives */ return { t: (el.id || el.className || el.tagName) + ' « ' + (el.textContent || el.value || '').trim().slice(0, 24) + ' »', w: Math.round(w), h: Math.round(h) }; })
    .filter(x => x.h < 44 || x.w < 44));
  need(!petits.length, `${tag} ${etat} : cibles sous 44 px : ${JSON.stringify(petits)}`);
}
const unH1 = async (p, tag, etat) => need((await p.$$eval('h1', l => l.length)) === 1, `${tag} ${etat} : un seul h1`);

(async () => {
  const b = await chromium.launch();

  /* ---------- A. le moteur seul : valeurs de contrôle de SPEC § 5.1, contrat de l’API ---------- */
  {
    const { ctx, p } = await nouvellePage(b, { w: 1440, h: 900, tag: 'api' });
    await p.goto(BASE + '/commander.html', { waitUntil: 'networkidle' });
    await pret(p);
    const r = await api(p, function (A, SEL) {
      var px = function (sel, s) { var d = A.prix(sel, s); return d.ok ? d.unitaire : d.erreurs.map(function (e) { return e.code; }).join(','); };
      var plus = function (o, k) { var n = JSON.parse(JSON.stringify(o)); for (var x in k) n[x] = k[x]; return n; };
      var o = {};
      o.version = A.version;
      o.fonctions = ['secteurs', 'secteur', 'secteurAffiche', 'apercuSecteur', 'definirSecteur', 'menu', 'produit', 'parNumero', 'disponible', 'vue', 'formats', 'optionsPate', 'supplementsPossibles', 'ingredientsSpeciale', 'pates', 'prixMin', 'prix', 'ajouter', 'remplacer', 'quantite', 'retirer', 'vider', 'panier', 'texteLigne', 'euros'].filter(function (f) { return typeof A[f] !== 'function'; });
      o.secteur0 = [A.secteur(), A.secteurAffiche()];
      o.dynF = px(SEL.dyn40, 'forbach'); o.dynB = px(SEL.dyn40, 'merlebach');
      o.dyn4060B = px({ type: 'produit', id: 'pizza-17-dynamite', format: '40x60', pate: 'calzone' }, 'merlebach');
      o.bolo = [px({ type: 'produit', id: 'pizza-14-bolognaise', format: '29', pate: 'calzone' }, 'forbach'), px({ type: 'produit', id: 'pizza-14-bolognaise', format: '29', pate: 'calzone' }, 'merlebach')];
      o.reineSA = px({ type: 'produit', id: 'pizza-02-reine', format: '40x60', pate: 'double' }, 'saint-avold');
      o.kansas = ['forbach', 'merlebach', 'saint-avold'].map(function (s) { return [px(SEL.kansas, s), A.optionsPate('pizza-35-kansas', '29', s).length, A.formats('pizza-35-kansas', s).length]; });
      o.spe = [px(plus(SEL.speciale, { format: '40' }), 'forbach'), px(plus(SEL.speciale, { format: '40' }), 'merlebach')];
      o.speKo = [px(plus(SEL.speciale, { ingredients: ['chorizo', 'poivrons', 'oignons'] }), 'forbach'), px(plus(SEL.speciale, { ingredients: ['chorizo', 'chorizo', 'oignons', 'olives'] }), 'forbach'), px(plus(SEL.speciale, { ingredients: ['chorizo', 'saumon', 'oignons', 'olives'] }), 'forbach'), px(plus(SEL.speciale, { pate: 'calzone' }), 'forbach')];
      o.n27 = [A.parNumero(27, 'forbach').id, A.formats('pizza-27-carbo', 'forbach').map(function (f) { return f.prix; }), A.parNumero(27, 'saint-avold').id, A.formats('pizza-27-sucuk', 'saint-avold').map(function (f) { return f.prix; }), A.disponible('pizza-27-carbo', 'saint-avold'), A.parNumero(36, 'forbach')];
      o.pates = ['forbach', 'saint-avold'].map(function (s) { return px(SEL.pates, s); }).concat([px(plus(SEL.pates, { choix: 'Penne Rigate' }), 'merlebach')]);
      o.rav = px(SEL.raviolis, 'merlebach');
      o.ravF = px(SEL.raviolis, 'forbach');
      o.scampi = px(plus(SEL.pates, { sauce: 'sauce-scampi' }), 'saint-avold');
      o.patesKo = [px(plus(SEL.pates, { sauce: '' }), 'forbach'), px(plus(SEL.pates, { fromages: [] }), 'forbach'), px(plus(SEL.pates, { fromages: ['parmesan', 'parmesan'] }), 'forbach'), px(plus(SEL.pates, { fromages: ['cheddar'] }), 'forbach'), px(plus(SEL.pates, { choix: '' }), 'forbach')];
      o.tira = [px({ type: 'produit', id: 'dessert-tiramisu', format: 'unique' }, 'forbach'), px({ type: 'produit', id: 'dessert-tiramisu', format: 'unique' }, 'merlebach'), px(SEL.tiramisu, 'merlebach'), px(plus(SEL.tiramisu, { choix: 'fraise' }), 'merlebach')];
      o.chevre = [px(plus(SEL.reine29, { supplements: [{ ingredient: 'chèvre' }] }), 'forbach'), px(plus(SEL.reine29, { supplements: [{ ingredient: 'chèvre' }] }), 'merlebach'), px(SEL.reine29, 'merlebach')];
      o.divers = [px({ type: 'produit', id: 'inconnu', format: '29' }), px({ type: 'produit', id: 'pizza-02-reine' }), px({ type: 'produit', id: 'pizza-02-reine', format: '33' }), px(plus(SEL.reine29, { note: new Array(142).join('x') })), px({ type: 'produit', id: 'flamm-gratinee', format: '29', pate: 'double' }, 'merlebach'), px({ type: 'produit', id: 'pizza-02-reine', format: '29', pate: 'epaisse' }, 'forbach'), px({ type: 'produit', id: 'pizza-02-reine', format: '29', pate: 'epaisse' }, 'merlebach')];
      o.sansSecteur = A.ajouter(SEL.reine29).erreurs[0].code;
      o.euros = A.euros(9.8);
      o.gele = (function () { try { A.menu().tarifs_valides = true; } catch (e) {} var v = A.vue('pizza-02-reine'); v.nom = 'x'; return [A.menu().tarifs_valides, A.vue('pizza-02-reine').nom, A.menu().concepts.actif, A.menu().livraison_validee, A.menu().commande.sms_commande, A.menu().commande.endpoint]; })();
      o.vue30 = [A.vue('pizza-30-o-cadre', 'merlebach').mention, A.vue('pizza-30-o-cadre', 'forbach').mention || null, A.vue('salade-o-cadre', 'forbach').halal, A.vue('pizza-17-dynamite', 'forbach').calzone, A.vue('pizza-14-bolognaise', 'forbach').calzone, !!A.vue('pizza-17-dynamite', 'forbach').photo];
      o.min = A.prixMin(['pizza-02-reine', 'pizza-17-dynamite'], 'forbach');
      o.pv = [A.pates('forbach').fromages.gratine, A.pates('merlebach').fromages.gratine.supplement, A.pates('saint-avold').sauces.length, A.pates('forbach').sauces.length, A.ingredientsSpeciale('forbach').some(function (i) { return i.id === 'saumon'; })];
      return o;
    }, SEL);
    const eq = (a, e, quoi) => need(JSON.stringify(a) === JSON.stringify(e), `API ${quoi} : ${JSON.stringify(a)} ≠ ${JSON.stringify(e)}`);
    eq(r.version, 7, 'version'); eq(r.fonctions, [], 'fonctions manquantes'); eq(r.secteur0, [null, 'forbach'], 'secteur par défaut');
    eq(r.dynF, 22.5, 'n° 17 40 calzone + champignons Forbach'); eq(r.dynB, 23.5, 'idem Betting'); eq(r.dyn4060B, 'pate_invalide', 'n° 17 40x60 calzone Betting');
    eq(r.bolo, ['pate_invalide', 10.8], 'n° 14 calzone'); eq(r.reineSA, 29, 'n° 2 40x60 double pâte Saint-Avold');
    eq(r.kansas, [[11, 0, 1], [11, 0, 1], [11, 0, 1]], 'n° 35'); eq(r.spe, [19.5, 21], 'n° 29 40 cm');
    eq(r.speKo, ['ingredients_nombre', 'ingredients_nombre', 'ingredient_invalide,ingredients_nombre', 'pate_invalide'], 'n° 29 refus');
    eq(r.n27, ['pizza-27-carbo', [10.5, 19.5, 29], 'pizza-27-sucuk', [10.5, 21, 29.5], false, null], 'n° 27');
    eq(r.pates, [12.3, 12.3, 12.3], 'pâtes Penne Carbonara 2 fromages'); eq(r.rav, 15.5, 'raviolis Betting'); eq(r.ravF, 'gratine_indisponible', 'gratiné Forbach'); eq(r.scampi, 'sauce_indisponible', 'Scampi Saint-Avold');
    eq(r.patesKo, ['sauce_requise', 'fromages_nombre', 'fromages_nombre', 'fromage_invalide', 'choix_requis'], 'pâtes refus');
    eq(r.tira, [4.5, 'choix_requis', 4, 'choix_invalide'], 'tiramisu'); eq(r.chevre, ['supplement_invalide', 9, 8], '+ chèvre');
    eq(r.divers, ['produit_inconnu', 'format_requis', 'format_invalide', 'note_longue', 'pate_invalide', 'pate_invalide', 9], 'refus divers');
    eq(r.sansSecteur, 'secteur_requis', 'ajout sans secteur'); eq(plat(r.euros), '9,80 €', 'euros');
    eq(r.gele, [false, 'Reine', false, false, false, ''], 'menu gelé, drapeaux éteints');
    eq(r.vue30, ['(pizza tiède)', null, false, true, false, true], 'vue résolue par secteur');
    eq(r.min, 8, 'prixMin'); eq(r.pv, [null, 1, 10, 11, false], 'pâtes par secteur');
    log('API : valeurs de contrôle', errors.length ? 'EN ÉCART' : 'conformes');

    /* une page sans #commande-app : le moteur n’écrit rien dans le DOM */
    await p.route('**/__sans-app.html', route => route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>t</title></head><body><main><p id="x">x</p></main><script src="assets/js/order.js"></script></body></html>' }));
    await p.goto(BASE + '/__sans-app.html');
    const avant = await p.evaluate(() => document.documentElement.outerHTML);
    await pret(p);
    await api(p, function (A, SEL) { A.definirSecteur('forbach'); A.ajouter(SEL.reine29); A.vider(); }, SEL);
    need(avant === await p.evaluate(() => document.documentElement.outerHTML), 'page sans #commande-app : le DOM a été modifié');
    await ctx.close();
  }

  /* ---------- B. le parcours, à 1440 et à 390 ---------- */
  for (const vp of [{ w: 1440, h: 900, tag: '1440' }, { w: 390, h: 844, tag: '390' }]) {
    const mob = vp.w < 900, T = vp.tag;
    const { ctx, p, reqs } = await nouvellePage(b, vp);
    await p.goto(BASE + '/commander.html', { waitUntil: 'networkidle' });
    await pret(p);
    need(await p.evaluate(() => document.documentElement.lang === 'fr'), T + ' lang="fr"');
    await unH1(p, T, 'vide');
    need(await p.isVisible('#cm-vide a[href="carte.html"]'), T + ' ticket vide : bouton « Choisir sur la carte »');
    need(!(await p.isVisible('#etape-coordonnees')), T + ' ticket vide : pas de formulaire');
    await sansDebordement(p, T, 'vide'); await cibles(p, T, 'vide');
    await shot(p, T, '01-vide');

    /* le secteur par le code postal, puis par le casier */
    await p.fill('#cp', '57600');
    need(/Forbach/.test(await p.textContent('.sector-pick.is-active')), T + ' secteur par code postal');
    need((await api(p, A => A.secteur())) === 'forbach', T + ' definirSecteur par le champ');
    need(/Livraison OFFERTE plus de 25/.test(plat(await p.textContent('#cm-livraison'))) && /à confirmer avec le restaurant/.test(plat(await p.textContent('#cm-livraison'))), T + ' barème imprimé « à confirmer »');
    await shot(p, T, '02-secteur');

    /* une pizza dans chaque taille, un calzone, une double pâte, la Spéciale, des pâtes à sauce payante, un dessert */
    const textes = await api(p, function (A, SEL) {
      var add = function (s, q) { var r = A.ajouter(s, q); return r.ok ? A.texteLigne(r.ligne) : JSON.stringify(r.erreurs); };
      return [add(SEL.reine29), add(SEL.dyn40, 2), add(SEL.sic4060), add(SEL.speciale), add(SEL.kansas), add(SEL.flamm), add(SEL.pates), add(SEL.mousse), add(SEL.reine29)];
    }, SEL);
    const attendusF = [
      '1 x n° 2 Reine · 29 cm : 8,00 €',
      '2 x n° 17 Dynamite · 40 cm · en calzone (+ 1,50 €, à confirmer) · + champignons (+ 2,00 €) : 45,00 €',
      '1 x n° 3 Sicilienne · 40x60 cm · double pâte fromage (+ 2,00 €, à confirmer) : 28,00 €',
      '1 x n° 29 Spéciale · 29 cm · chorizo, poivrons, oignons, chèvre : 10,50 €',
      '1 x n° 35 Kansas · 29 cm : 11,00 €',
      '1 x Flamm Gratinée · 40 cm : 17,00 €',
      '1 x Pâtes fraîches · Penne · sauce Carbonara (+ 2,00 €) · parmesan + emmental (+ 0,50 €) : 12,30 €',
      '1 x Mousse au chocolat : 3,00 €',
      '2 x n° 2 Reine · 29 cm : 16,00 €',
    ];
    textes.forEach((t, i) => need(plat(t) === attendusF[i], `${T} texteLigne : « ${plat(t)} » ≠ « ${attendusF[i]} »`));
    let pn = await api(p, A => A.panier());
    need(pn.lignes.length === 8 && pn.nombre === 10, T + ' 8 lignes, 10 articles (ajout identique fusionné) : ' + pn.lignes.length + '/' + pn.nombre);
    need(Math.round(pn.sous_total * 100) === 1600 + 4500 + 2800 + 1050 + 1100 + 1700 + 1230 + 300, T + ' sous-total Forbach au centime : ' + pn.sous_total);
    await p.waitForSelector('.cm-ligne');
    need((await p.$$eval('.cm-ligne', l => l.length)) === 8, T + ' 8 lignes à l’écran');
    need(plat(await p.textContent('#cm-total')) === eur(pn.sous_total), T + ' total affiché = panier()');
    need(plat(await p.textContent('#cm-total-label')) === 'Total hors livraison', T + ' « Total hors livraison »');
    need(/Livraison OFFERTE plus de 25/.test(plat(await p.textContent('#cm-palier'))), T + ' palier imprimé correspondant au sous-total');
    need(await p.isVisible('#etape-coordonnees'), T + ' formulaire présent dès que le ticket est rempli');
    const liens = await p.$$eval('.cm-ligne__modif', l => l.map(a => a.getAttribute('href')));
    need(liens.some(h => /^carte\.html#\/p\/pizza-17-dynamite\?ligne=/.test(h)) && liens.some(h => /^carte\.html#\/composer\?ligne=/.test(h)) && liens.some(h => /^carte\.html#\/pates\?ligne=/.test(h)), T + ' liens « Modifier sur la carte » : ' + liens.join(' '));
    await sansDebordement(p, T, 'ticket'); await cibles(p, T, 'ticket');
    await shot(p, T, '03-ticket');
    await p.locator('#ticket').screenshot({ path: path.join(SHOTS, `commande-${T}-03b-ticket-lignes.png`) });

    /* rien n’est stocké en prix ; rechargement : le ticket revient, re-tarifé */
    const brut = await p.evaluate(() => localStorage.getItem('ocadre-commande-v7'));
    need(brut && !/prix|unitaire|total|"\d+[.,]\d\d"/.test(brut) && JSON.parse(brut).v === 7 && JSON.parse(brut).lignes.length === 8, T + ' stockage v7 sans prix');
    await p.evaluate(() => localStorage.setItem('ocadre-order', '{"secteur":"forbach","cart":[]}'));
    await p.reload({ waitUntil: 'networkidle' }); await pret(p);
    const pn2 = await api(p, A => A.panier());
    need(JSON.stringify(pn2) === JSON.stringify(pn), T + ' rechargement : panier identique, re-tarifé');
    need((await p.evaluate(() => localStorage.getItem('ocadre-order'))) === null, T + ' ancienne clé ocadre-order supprimée');
    if (mob) need(await p.isVisible('#ctx') && !(await p.isVisible('#etape-ou')), T + ' secteur connu : étape 1 repliée en ligne de contexte');

    /* quantités : +, champ, −, borne 20 ; retrait */
    const L = cle => `.cm-ligne[data-cle="${cle}"]`;
    const cleDyn = pn.lignes[1].cle, cleMousse = pn.lignes[7].cle, cleKansas = pn.lignes[4].cle;
    await p.click(L(cleDyn) + ' [data-d="1"]');
    need((await p.inputValue(L(cleDyn) + ' input')) === '3' && plat(await p.textContent(L(cleDyn) + ' .cm-ligne__prix b')) === '67,50 €', T + ' + : 3 x 22,50 = 67,50 €');
    need(await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-d') === '1'), T + ' le focus reste sur « + »');
    await p.waitForFunction(() => /quantité 3/.test(document.getElementById('toast').textContent));
    await p.fill(L(cleDyn) + ' input', '25'); await p.press(L(cleDyn) + ' input', 'Tab');
    need((await p.inputValue(L(cleDyn) + ' input')) === '20', T + ' quantité bornée à 20');
    await p.fill(L(cleDyn) + ' input', '2'); await p.press(L(cleDyn) + ' input', 'Tab');
    await p.click(L(cleDyn) + ' [data-d="-1"]');
    need((await p.inputValue(L(cleDyn) + ' input')) === '1' && plat(await p.textContent(L(cleDyn) + ' .cm-ligne__prix b')) === '22,50 €', T + ' − : 1 x 22,50 €');
    need(await p.$eval(L(cleDyn) + ' [data-d="-1"]', el => el.disabled), T + ' « − » inactif à 1 (le retrait a son bouton)');
    await p.click(L(cleKansas) + ' [data-retirer]');
    await p.waitForFunction(() => /Retiré du ticket/.test(document.getElementById('toast').textContent));
    need((await p.$$eval('.cm-ligne', l => l.length)) === 7 && !(await p.$(L(cleKansas))), T + ' retrait de la n° 35');
    pn = await api(p, A => A.panier());
    need(Math.round(pn.sous_total * 100) === 1600 + 2250 + 2800 + 1050 + 1700 + 1230 + 300 && plat(await p.textContent('#cm-total')) === eur(pn.sous_total), T + ' total après quantités et retrait : ' + pn.sous_total);
    await shot(p, T, '04-quantites');

    /* « Avec ça ? » : au plus une, un produit réel sans alcool, refusable */
    if (await p.isVisible('#cm-avec')) {
      const id = await api(p, A => { var t = document.querySelector('#cm-avec b').textContent; return A.menu().produits.filter(function (x) { return !x.degre_alcool && t.indexOf(x.nom) >= 0; }).length; });
      need(id >= 1, T + ' suggestion : produit réel sans alcool');
      await p.click('#cm-avec-non');
      need(!(await p.isVisible('#cm-avec')) || (await p.$$eval('#cm-avec b', l => l.length)) === 1, T + ' suggestion refusée');
    }

    /* changer de carte avec un ticket rempli : l’aperçu, puis la confirmation */
    await api(p, function (A) { A.ajouter({ type: 'produit', id: 'pizza-27-carbo', format: '29' }); });
    if (mob) await p.click('#ctx-edit');
    await p.click('.sector-pick[data-secteur="merlebach"]');
    await p.waitForSelector('#cm-secteur-confirm:not([hidden])');
    const dit = plat(await p.textContent('#cm-secteur-confirm'));
    need(/En passant à la carte de Freyming-Merlebach : 2 lignes retirées, 3 prix modifiés, 1 ligne écrite autrement\. Continuer \?/.test(dit), T + ' aperçu du changement de carte : ' + dit.slice(0, 160));
    need(/n° 27 Carbo n'est pas sur la carte de Freyming-Merlebach/.test(dit) && /Mousse au chocolat n'est pas sur la carte/.test(dit), T + ' raisons des retraits');
    need((await api(p, A => A.secteur())) === 'forbach', T + ' rien n’est appliqué avant la réponse');
    await shot(p, T, '05-changer-de-carte', false);
    await p.click('#cm-attente-non');
    need((await api(p, A => A.secteur())) === 'forbach' && (await api(p, A => A.panier().lignes.length)) === 8, T + ' « Garder la carte » ne change rien');
    await p.click('.sector-pick[data-secteur="merlebach"]');
    await p.click('#cm-attente-oui');
    pn = await api(p, A => A.panier());
    need(pn.secteur === 'merlebach' && pn.lignes.length === 6, T + ' carte de Betting : 6 lignes restantes (' + pn.lignes.length + ')');
    const tB = pn.lignes.map(l => l.cle + '|' + l.unitaire + '|' + l.details.join(';')).join('\n');
    need(/\|23\.5\|en calzone \(\+ 2,00.€\);\+ champignons \(\+ 2,00.€\)/.test(tB), T + ' n° 17 re-tarifée à Betting : 19,50 + 2 + 2');
    need(/\|33\|double pâte fromage \(\+ 6,00.€\)/.test(tB), T + ' n° 3 40x60 double pâte à Betting : 27 + 6');
    need(/Penne Rigate/.test(tB), T + ' « Penne » devient « Penne Rigate », le nom imprimé à Betting');
    need(/LIVRAISON|Livraison sur secteur \+ 2 €/.test(plat(await p.textContent('#cm-livraison'))), T + ' barème de Betting : deux zones');
    /* les lignes propres à Betting : raviolis gratinés, tiramisu au choix, soda au choix */
    const textesB = await api(p, function (A, SEL) {
      var add = function (s) { var r = A.ajouter(s); return r.ok ? A.texteLigne(r.ligne) : JSON.stringify(r.erreurs); };
      return [add(SEL.raviolis), add(SEL.tiramisu), add({ type: 'produit', id: 'boisson-sodas-33-cl', format: 'unique', choix: 'Coca-Cola', note: 'sans glaçons' })];
    }, SEL);
    ['1 x Raviolis · farce Saumon (+ 1,70 €) · sauce 4 fromages (+ 2,00 €) · mozzarella · gratiné (+ 1,00 €) : 15,50 €', '1 x Tiramisu · speculos : 4,00 €', '1 x Sodas 33 cl · Coca-Cola : 2,00 € – sans glaçons']
      .forEach((e, i) => need(plat(textesB[i]) === e, `${T} texteLigne Betting : « ${plat(textesB[i])} » ≠ « ${e} »`));
    pn = await api(p, A => A.panier());
    const somme = pn.lignes.reduce((n, l) => n + Math.round(l.unitaire * 100) * l.qte, 0);
    need(Math.round(pn.sous_total * 100) === somme && somme === 1600 + 2350 + 3300 + 1050 + 1800 + 1230 + 1550 + 400 + 200, T + ' sous-total Betting au centime : ' + pn.sous_total);

    /* à emporter : plus de frais, plus d’adresse ; puis retour en livraison */
    if (mob && !(await p.isVisible('.mode-pick[data-mode="emporter"]'))) await p.click('#ctx-edit');
    await p.click('.mode-pick[data-mode="emporter"]');
    need(!(await p.isVisible('#cm-livraison-row')) && !(await p.isVisible('#adresse')) && plat(await p.textContent('#cm-total-label')) === 'Total', T + ' à emporter : ni livraison ni adresse');
    await p.click('.mode-pick[data-mode="livraison"]');
    need(await p.isVisible('#adresse'), T + ' livraison : adresse demandée');
    await p.click('#etape1-suivant');

    /* le formulaire : erreurs, puis validation */
    await p.click('#cm-continuer');
    await p.waitForFunction(() => document.activeElement && document.activeElement.id === 't-etape3');
    await p.click('#form-commande button[type=submit]');
    need(/Choisissez une heure/.test(await p.textContent('#slots-msg')), T + ' erreur : créneau manquant');
    await shot(p, T, '06-erreur-creneau', false);
    await p.click('#slots [data-time]');
    await p.fill('#telephone', '0612');
    await p.click('#form-commande button[type=submit]');
    const msg = plat(await p.textContent('#form-msg'));
    need(/Il manque une information/.test(msg) && /numéro de téléphone semble incomplet/.test(msg) && /moyen de paiement/.test(msg), T + ' erreurs du formulaire : ' + msg);
    need((await p.$$eval('#form-commande [aria-invalid="true"]', l => l.length)) === 7, T + ' sept éléments signalés (prénom, nom, téléphone, adresse, code postal, ville, groupe du paiement)');
    need(/Champ obligatoire/.test(await p.textContent('#err-prenom')) && /dix chiffres/.test(await p.textContent('#err-telephone')) && /Choisissez le moyen de paiement/.test(await p.textContent('#pay-msg')), T + ' message sous chaque champ fautif');
    need(await p.evaluate(() => document.activeElement && document.activeElement.id === 'prenom'), T + ' focus sur le premier champ fautif');
    need(!(await p.isVisible('#confirmation')), T + ' pas de ticket final tant qu’il y a des erreurs');
    await sansDebordement(p, T, 'erreurs'); await cibles(p, T, 'formulaire');
    await shot(p, T, '07-erreurs-formulaire');
    await p.fill('#prenom', 'Camille'); await p.fill('#nom', 'Essai'); await p.fill('#telephone', '06 12 34 56 78');
    await p.fill('#adresse', '1 rue de l’Essai'); await p.fill('#cp2', '57800'); await p.fill('#ville', 'Betting'); await p.fill('#note', 'Interphone 12');
    const moyens = await p.$$eval('#pay-radios label', l => l.map(x => x.textContent));
    need(JSON.stringify(moyens) === JSON.stringify(await api(p, A => A.menu().paiement_imprime.moyens)), T + ' moyens de paiement = ceux de menu.json : ' + moyens.join(', '));
    await p.click('#pay-radios label:has-text("Espèces")');
    const lignesAvant = pn.lignes.map(l => plat(l.designation));
    const texteAvant = await api(p, A => A.panier().lignes.map(function (l) { return A.texteLigne(l); }));
    await shot(p, T, '08-formulaire-rempli');
    await p.click('#form-commande button[type=submit]');
    await p.waitForSelector('#confirmation:not([hidden]) .ticket');

    /* l’appel : le ticket que le client lit au téléphone */
    await unH1(p, T, 'ticket final');
    const recap = plat(await p.textContent('.confirm__recap'));
    texteAvant.forEach(t => need(recap.indexOf(plat(t)) >= 0, `${T} ticket final : ligne absente « ${plat(t)} »`));
    need(recap.indexOf('TOTAL hors livraison : ' + eur(pn.sous_total)) >= 0, T + ' ticket final : TOTAL hors livraison ' + eur(pn.sous_total));
    need(/Livraison : frais à confirmer avec le restaurant/.test(recap) && /carte publiée : Livraison sur secteur \+ 2 €/.test(recap), T + ' ticket final : livraison « à confirmer », palier imprimé');
    need(/Prix de la carte publiée par le restaurant \(carte de Freyming-Merlebach\), confirmés à la commande\./.test(recap), T + ' ticket final : phrase de prix avec la carte');
    need(/Paiement prévu : Espèces/.test(recap) && /Camille Essai · 06 12 34 56 78/.test(recap) && /Note : Interphone 12/.test(recap), T + ' ticket final : coordonnées');
    const vis = plat(await p.innerText('#confirmation'));
    lignesAvant.forEach(d => need(vis.indexOf(d) >= 0, `${T} ticket affiché : « ${d} » absent`));
    need(vis.indexOf(eur(pn.sous_total)) >= 0 && /en calzone \(\+ 2,00 €\)/.test(vis) && /gratiné \(\+ 1,00 €\)/.test(vis) && /chorizo, poivrons, oignons, chèvre/.test(vis), T + ' ticket affiché : options et total');
    need(await p.isVisible('.confirm__tel[href="tel:+33387006662"]'), T + ' bouton d’appel du restaurant');
    need(!(await p.$('.confirm__sms')), T + ' pas de SMS (sms_commande faux)');
    const corps = plat(await p.innerText('body'));
    need(!/envoyée|reçue|bien reçu|C'est envoyé/i.test(corps), T + ' aucun texte ne dit « envoyée » ou « reçue »');
    need(/rien n'est parti/.test(corps), T + ' le ticket dit que rien n’est parti');
    need((await api(p, A => A.panier().lignes.length)) === 0, T + ' ticket vidé une fois le ticket final gardé');
    await sansDebordement(p, T, 'ticket final'); await cibles(p, T, 'ticket final');
    await shot(p, T, '09-appel');
    await p.locator('.ticket').screenshot({ path: path.join(SHOTS, `commande-${T}-09b-ticket-final.png`) });
    await p.reload({ waitUntil: 'networkidle' }); await pret(p);
    need(await p.isVisible('#confirmation .ticket'), T + ' rechargement : le ticket final est gardé');
    await unH1(p, T, 'ticket final rechargé');
    /* « Modifier ce ticket » : les lignes reviennent */
    await Promise.all([p.waitForNavigation(), p.click('#cm-reprendre')]);
    await pret(p);
    need((await api(p, A => A.panier().sous_total)) === pn.sous_total && (await p.$$eval('.cm-ligne', l => l.length)) === 9, T + ' « Modifier ce ticket » rend les 9 lignes');
    /* aucune requête hors du site (polices Google déjà présentes dans « base » exceptées) */
    const dehors = reqs.filter(u => u.indexOf(BASE) !== 0 && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u) && !/^data:/.test(u));
    need(!dehors.length, T + ' requêtes hors du site : ' + dehors.join(' '));
    need(!reqs.some(u => /\.(png|jpe?g|webp)$/.test(u) && /img\/3d\//.test(u)), T + ' aucune image de synthèse chargée sur cette page');
    await ctx.close();
  }

  /* ---------- C. largeurs 320 et 768, CLS, anciennes ancres, échec de chargement, sans JS, mouvement réduit ---------- */
  const graine = JSON.stringify({ v: 7, secteur: 'saint-avold', mode: 'livraison', lignes: [
    { cle: 'a', selection: SEL.dyn40, qte: 2 }, { cle: 'b', selection: SEL.speciale, qte: 1 }, { cle: 'c', selection: { type: 'pates', base: 'pates', choix: 'Penne', sauce: 'sauce-rustico', fromages: ['Parmesan'] }, qte: 1 },
    { cle: 'd', selection: { type: 'produit', id: 'dessert-pizza-nutella', format: '8-12 personnes', choix: ['poire', 'banane'], note: 'pour un anniversaire, bien garnie' }, qte: 1 },
    { cle: 'e', selection: { type: 'produit', id: 'pizza-27-carbo', format: '29' }, qte: 1 }] });
  for (const vp of [{ w: 320, h: 640, tag: '320' }, { w: 768, h: 1024, tag: '768' }, { w: 1440, h: 900, tag: '1440-cls' }, { w: 390, h: 844, tag: '390-cls' }, { w: 1920, h: 1080, tag: '1920' }]) {
    const { ctx, p } = await nouvellePage(b, vp);
    await ctx.addInitScript(g => { try { if (!sessionStorage.getItem('graine')) { localStorage.setItem('ocadre-commande-v7', g); sessionStorage.setItem('graine', '1'); } } catch (e) {}
      window.__cls = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {} }, graine);
    await p.goto(BASE + '/commander.html', { waitUntil: 'networkidle' }); await pret(p);
    await p.waitForTimeout(400);
    const cls = await p.evaluate(() => window.__cls);
    log(vp.tag, 'CLS au chargement (ticket rempli, secteur connu) :', cls.toFixed(4));
    need(cls < 0.1, vp.tag + ' CLS ' + cls.toFixed(4) + ' ≥ 0,1');
    const pn = await api(p, A => A.panier());
    need(pn.lignes.length === 4 && /n° 27 Carbo n'est pas sur la carte de Saint-Avold/.test(plat(await p.textContent('#cm-relecture'))), vp.tag + ' relecture : la ligne impossible est retirée et signalée');
    need(Math.round(pn.sous_total * 100) === 2 * (1950 + 300 + 200) + 1050 + (980 + 500) + 3000, vp.tag + ' sous-total Saint-Avold : ' + pn.sous_total);
    await sansDebordement(p, vp.tag, 'ticket'); await cibles(p, vp.tag, 'ticket'); await unH1(p, vp.tag, 'ticket');
    await shot(p, vp.tag, '03-ticket');
    if (vp.w < 900) await p.click('#ctx-edit');
    await sansDebordement(p, vp.tag, 'étape 1 ouverte'); await cibles(p, vp.tag, 'étape 1');
    await p.click('.sector-pick[data-secteur="forbach"]');
    await p.waitForSelector('#cm-secteur-confirm:not([hidden])');
    await sansDebordement(p, vp.tag, 'changement de carte'); await cibles(p, vp.tag, 'changement de carte');
    await p.click('#cm-attente-non');
    await p.click('#etape1-suivant');
    await p.click('#slots [data-time]'); await p.fill('#prenom', 'A'); await p.fill('#nom', 'B'); await p.fill('#telephone', '0612345678'); await p.fill('#adresse', '1 rue X'); await p.fill('#cp2', '57500'); await p.fill('#ville', 'Saint-Avold');
    await p.click('#pay-radios label >> nth=3');
    await p.click('#form-commande button[type=submit]');
    await p.waitForSelector('#confirmation:not([hidden]) .ticket');
    const recap = plat(await p.textContent('.confirm__recap'));
    need(/1 x Pizza dessert · 8-12 personnes · poire, banane : 30,00 € – pour un anniversaire, bien garnie/.test(recap) && /TOTAL hors livraison : 104,30 €/.test(recap) && /carte publiée : Livraison OFFERTE plus de 25 ?€ de commande\./.test(recap), vp.tag + ' ticket final Saint-Avold : ' + recap.replace(/\n/g, ' / ').slice(0, 700));
    need(/lieu de retrait/.test(recap) === false && /O'Cadre Saint-Avold/.test(recap), vp.tag + ' restaurant du ticket');
    await sansDebordement(p, vp.tag, 'ticket final'); await cibles(p, vp.tag, 'ticket final');
    await shot(p, vp.tag, '09-appel');
    await ctx.close();
  }
  {
    /* anciennes ancres de la v6 */
    const ctx = await b.newContext(); const p = await ctx.newPage();
    await p.goto(BASE + '/commander.html#cat-pizzas').catch(() => {});
    await p.waitForURL(/carte\.html#\/carte$/, { timeout: 5000 }).catch(() => {});
    need(/carte\.html#\/carte$/.test(p.url()), 'commander.html#cat-… redirige vers carte.html#/carte : ' + p.url());
    await ctx.close();
  }
  {
    /* ?secteur= et ?mode= */
    const { ctx, p } = await nouvellePage(b, { w: 1440, h: 900, tag: 'params' });
    await p.goto(BASE + '/commander.html?secteur=saint-avold&mode=emporter', { waitUntil: 'networkidle' }); await pret(p);
    need(JSON.stringify(await api(p, A => [A.secteur(), A.panier().mode])) === '["saint-avold","emporter"]', '?secteur= et ?mode= lus');
    need(/lieu de retrait à confirmer/.test(await p.textContent('#secteur-info')), 'Saint-Avold à emporter : lieu de retrait à confirmer (pas d’adresse inventée)');
    await ctx.close();
  }
  {
    /* menu.json introuvable : classes d’échec, numéros de téléphone, rien de mort */
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    await p.route('**/assets/data/menu.json', r => r.abort());
    await p.goto(BASE + '/commander.html', { waitUntil: 'load' });
    await p.waitForFunction(() => document.documentElement.classList.contains('carte-failed'));
    need(await p.evaluate(() => document.documentElement.classList.contains('order-failed') && window.OCadre.commande.pret.then(() => false, () => true)), 'échec : pret rejetée, classes carte-failed et order-failed');
    need(await p.isVisible('.order-fallback a[href^="tel:"]') && !(await p.isVisible('.order-body')) && !(await p.isVisible('#etape-ou')), 'échec : il reste le message et les numéros');
    await p.screenshot({ path: path.join(SHOTS, 'commande-390-10-echec.png') });
    await ctx.close();
  }
  {
    /* sans JavaScript */
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }); const p = await ctx.newPage();
    await p.goto(BASE + '/commander.html', { waitUntil: 'load' });
    need(await p.isVisible('h1') && await p.isVisible('.cmd-secours--nojs a[href^="tel:"]') && await p.isVisible('.cmd-secours--nojs a[href="carte.html"]'), 'sans JS : titre, numéros, lien vers la carte');
    need(!(await p.isVisible('.order-body')) && !(await p.isVisible('#etape-ou')), 'sans JS : aucun bouton mort');
    await p.screenshot({ path: path.join(SHOTS, 'commande-390-11-sans-js.png') });
    await ctx.close();
  }
  {
    /* mouvement réduit : la page est entière, aucune animation en cours après une action */
    const { ctx, p } = await nouvellePage(b, { w: 390, h: 844, tag: 'reduit' }, { reducedMotion: 'reduce' });
    await p.goto(BASE + '/commander.html?secteur=forbach', { waitUntil: 'networkidle' }); await pret(p);
    await api(p, function (A, SEL) { A.ajouter(SEL.dyn40); }, SEL);
    await p.click('.cm-ligne [data-d="1"]');
    need((await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && document.getElementById('commande-app').contains(a.effect && a.effect.target)).length)) === 0, 'mouvement réduit : aucune animation en cours dans l’application');
    need(plat(await p.textContent('#cm-total')) === '45,00 €', 'mouvement réduit : total lisible aussitôt');
    await ctx.close();
  }

  await b.close();
  if (errors.length) { console.log(errors.join('\n')); console.log(errors.length + ' error(s)'); process.exit(1); }
  console.log('no errors');
})().catch(e => { console.error(e); process.exit(1); });
